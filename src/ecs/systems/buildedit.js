/**
 * Buildings: the edit mode of landmarks (modelled or marked) and building footprints, so that spaces can be
 * filled tightly (ecs/systems/editsession.js has what all modes share). Click one and drag it, its arrows or its ring.
 * With snapping on it moves by whole metres and turns by 5 degrees, and a footprint moved freely jumps to a
 * corner of its neighbour that is nearly met.
 * N draws a new square, garden, plain building or monument marker; the corners of an outline can be dragged.
 * What belongs to a landmark goes with it: its lettering, plants and statues at once (CityPlan.followLandmarks), and what its
 * record has in plan coordinates, the way in, the decks people walk on and where travel arrives (`transform`).
 * A landmark with a levelled `pad` leaves its pad behind: the ground is levelled by tools/ground.js, so
 * `levelling()` names those for a rebuild.
 */
(function (Rome) {
  'use strict';

  const REACH = 25; // m from a landmark's point that still picks it
  const JOIN = 0.8; // m between two footprint corners that are brought together

  /** A paved square or open ground: flat, and under everything else. */
  const flat = (f) => f.type === 'plaza' || f.type === 'open';

  class BuildEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'BuildEdit', title: 'Buildings', noun: 'a building, square or monument', newNoun: 'square or building', kinds: ['landmarks', 'footprints'], newKind: 'footprints', bodyDrag: true });
      this.fresh = 'plaza'; // what the next new one is: a footprint type, or 'landmark'
    }

    /**
     * What the pointer is on. First the surface itself (a ray against the chunk meshes, so a big model can be picked
     * anywhere on it); then, on bare ground, the smallest footprint around the point, squares and open ground
     * last; then the nearest landmark within REACH.
     */
    pick(ray, g) {
      const hit = this.render.pickAt(ray.ndc, this.render.viewDistance);
      if (hit && (hit.kind === 'landmarks' || hit.kind === 'footprints')) {
        const rec = this.plan.get(hit.kind, hit.id);
        if (rec && this.plan.records(hit.kind).includes(rec) && !(hit.kind === 'footprints' && flat(rec))) return [hit.kind, rec];
      }
      if (!g) return null;
      let found = null, rank = Infinity;
      for (const f of this.plan.records('footprints')) {
        if (!Array.isArray(f.polygon) || f.polygon.length < 3 || !Rome.geom.pointInRing(g[0], g[1], f.polygon)) continue;
        const r = Math.abs(Rome.geom.signedArea(f.polygon)) + (flat(f) ? 1e9 : 0);
        if (r < rank) { rank = r; found = f; }
      }
      let best = null, bestD = REACH;
      for (const l of this.plan.records('landmarks')) {
        if (!Rome.schema.isPoint(l.position)) continue;
        const d = Math.hypot(l.position[0] - g[0], l.position[1] - g[1]);
        if (d < bestD) { bestD = d; best = l; }
      }
      // A landmark close by wins over a square or open ground that it stands on.
      if (best && (!found || flat(found))) return ['landmarks', best];
      return found ? ['footprints', found] : null;
    }

    make(kind, points) {
      const rec = super.make(kind, points);
      if (kind === 'landmarks') return rec;
      rec.type = this.fresh;
      if (!flat(rec)) rec.storeys = 3;
      return rec;
    }

    finishDraft() {
      super.finishDraft();
      if (!this.draft && this.record && this.record.type === 'plaza') { this.message = 'The ground still shows through the new square: it is cut away under it by Save and reload.'; this.session.tell(); }
    }

    /** What is being drawn: a monument is one point, the others are outlines. */
    setFresh(v) {
      this.fresh = v;
      const kind = v === 'landmark' ? 'landmarks' : 'footprints';
      if (this.draft && kind !== this.kind) { this.kind = kind; this.draft.points.length = 0; }
      this.newKind = kind;
      this.session.tell();
    }

    /** `doorEdges` and `colonnadeEdges` count the edges of the outline: edge k runs from corner k to the next. */
    spliced(rec, i, by) {
      const n = rec.polygon.length;
      for (const key of ['doorEdges', 'colonnadeEdges']) {
        if (!Array.isArray(rec[key])) continue;
        const out = new Set();
        for (const e of rec[key]) {
          if (by > 0) {
            if (e === i - 1 || (i === 0 && e === n - 2)) { out.add(e >= i ? e + 1 : e); out.add(i); } // the edge that was cut in two
            else out.add(e >= i ? e + 1 : e);
          } else out.add(e < i ? e : e === i ? (i + n - 1) % n : e - 1);
        }
        rec[key] = Array.from(out).sort((a, b) => a - b);
      }
    }

    meet() {
      const r = this.record;
      if (!r.polygon) return null;
      let best = JOIN, by = null;
      for (const f of this.plan.records('footprints')) {
        if (f === r || !Array.isArray(f.polygon)) continue;
        for (const q of f.polygon) for (const p of r.polygon) {
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (d < best) { best = d; by = [q[0] - p[0], q[1] - p[1]]; }
        }
      }
      return by;
    }

    transform(start, dx, dz, deg, centre) {
      super.transform(start, dx, dz, deg, centre);
      const rec = this.record, r = (v) => this.round(v), ground = (p) => this.terrain.heightAt(p[0], p[1]);
      if (this.kind !== 'landmarks' || !(start.approach || start.arrive || start.walk)) return;
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), up = ground(rec.position) - ground(start.position);
      const at = (p) => { // a third number is a height
        const x = p[0] - centre[0], z = p[1] - centre[1], q = [r(centre[0] + x * c - z * s + dx), r(centre[1] + x * s + z * c + dz)];
        return p.length > 2 ? q.concat(r(p[2] + up)) : q;
      };
      const block = (b) => {
        if (Array.isArray(b[0])) return b.map(at);
        const ring = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(at);
        if (deg % 90) return ring;
        const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
        return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      };
      for (const key of ['approach', 'arrive']) if (Array.isArray(start[key])) rec[key] = start[key].map(at);
      if (!start.walk || !Array.isArray(start.walk.decks)) return;
      rec.walk = Object.assign({}, start.walk, { decks: start.walk.decks.map((d) => {
        const deck = Object.assign({}, d, { level: r(d.level + up), ring: d.ring.map(at) });
        if (d.blocked) deck.blocked = d.blocked.map(block);
        if (d.looks) deck.looks = d.looks.map(at);
        if (d.stairs) deck.stairs = d.stairs.map((path) => path.map(at));
        return deck;
      }) });
    }

    reindex(live) {
      const keys = this.plan.reindexObjects(live);
      if (this.kind === 'landmarks') keys.push(...this.plan.followLandmarks());
      // A street that runs through an arch changes with it.
      const arch = this.record && this.record.passageHalf > 0;
      if (arch || this._arch) keys.push(...this.plan.reindexStreets(live));
      this._arch = arch; // and once more when it has gone
      if (!live) keys.push(...Rome.monumentZones.of(this.plan).refresh()); // what stood in the way comes back where it was, and goes where it is
      return keys;
    }

    /** Puts the picked thing at a typed place or heading. */
    _set(axis, v) {
      const c = this.centreOf();
      this.change((rec) => {
        const start = JSON.parse(JSON.stringify(rec));
        if (axis === 2) this.transform(start, 0, 0, v - (rec.headingDeg || 0), c);
        else this.transform(start, axis === 0 ? v - c[0] : 0, axis === 1 ? v - c[1] : 0, 0, c);
      });
    }

    controls() {
      const r = this.record, c = r && this.centreOf();
      if (this.draft) {
        return [{ label: 'What it is', options: [['plaza', 'Paved square'], ['open', 'Garden or open ground'], ['insula', 'Plain building'], ['landmark', 'Monument']], value: this.fresh, set: (v) => this.setFresh(v) }]
          .concat(this.fresh === 'landmark' ? [{ note: 'A monument shows as a marker until "Model" in its details names one.' }] : []);
      }
      if (!c) return [];
      const r1 = (v) => Math.round(v * 10) / 10;
      const list = [
        { label: 'East', number: r1(c[0]), unit: 'm', set: (v) => this._set(0, v) },
        { label: 'South', number: r1(c[1]), unit: 'm', set: (v) => this._set(1, v) },
      ];
      if (this.kind === 'landmarks') list.push({ label: 'Heading', keys: '{edit.left} {edit.right}', number: r1(r.headingDeg || 0), unit: '°', set: (v) => this._set(2, v) });
      if (this.kind === 'footprints') {
        const field = (key) => Rome.schema.KINDS.footprints.fields.find((f) => f.key === key), title = (v) => v.charAt(0).toUpperCase() + v.slice(1);
        if (r.type === 'plaza') list.push({ label: 'Paving', options: field('paving').options.map((v) => [v, title(v)]), picture: (v) => ({ surface: Rome.PAVED[v] }), value: r.paving || 'travertine', set: (v) => this.change((rec) => { rec.paving = v; }) });
        else if (r.type !== 'open') list.push({ label: 'Floors', step: 1, value: r.storeys || 1, set: (v) => this.change((rec) => { rec.storeys = Math.max(1, Math.min(8, v)); }) });
      }
      if (this.kind === 'landmarks' && r.modelId) {
        const Z = Rome.monumentZones, m = Z.marginOf(r);
        list.push({ label: 'Kept clear round it', step: 1, value: m, text: m < 0 ? 'Off' : m + ' m', set: (v) => this.change((rec) => { v = Math.max(Z.OFF, Math.min(Z.MOST, Math.round(v))); if (v === Z.MARGIN) delete rec.clearMargin; else rec.clearMargin = v; }) });
      }
      // The fill line round the outline (record field `fillEdge`; blank is on).
      list.push({ label: 'Paved strip round it', options: [[1, 'On'], [0, 'Off']], value: r.fillEdge === 0 ? 0 : 1,
        set: (v) => this.change((rec) => { if (v) delete rec.fillEdge; else rec.fillEdge = 0; }) });
      const n = this.plan.ties ? this.plan.ties.count(r.id) : 0;
      if (n) list.push({ note: (n === 1 ? '1 prop is' : n + ' props are') + ' tied to it and will move with it.' });
      return list;
    }

    /** Moved landmarks that stand on a levelled pad: their ground is still the old one. */
    levelling() {
      const names = [];
      for (const key of this.edited) {
        const [kind, id] = key.split(':');
        const r = kind === 'landmarks' && this.plan.get('landmarks', id);
        const moved = (was) => was.position.join() !== r.position.join() || (was.headingDeg || 0) !== (r.headingDeg || 0);
        if (r && r.pad && this.session.done.some((e) => e.kind === kind && e.id === id && e.before && moved(JSON.parse(e.before)))) names.push(r.name || id);
      }
      return names.length
        ? 'Moved off the ground made for them: ' + names.join(', ') + '. It is made again when you save with the server running, or by node tools/ground.js --write; the height of the floor stays what the record says (pad, level).'
        : '';
    }
  }

  Object.assign(Rome.systems, { BuildEditSystem });
})(window.Rome);
