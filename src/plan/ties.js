/**
 * Ties: a prop set down by hand can belong to another object of the plan, such as a temple, and keeps its place in it
 *. The record says so in two fields:
 *
 *     on     the id of the object
 *     onAt   how the object stood when position, headingDeg and lift of the prop were true: [x, z, heading], and as a
 *            fourth number the height of the prop above the foot of the object. A prop without `lift` has no fourth: it
 *            stands on the ground, wherever that is.
 *
 * The prop's own fields stay in world coordinates, so whatever reads props needs to know nothing of this. `settle` moves
 * those whose object stands otherwise than `onAt` says, by the difference, whoever moved it: the player, or a change to
 * the data files. If the object is gone, the prop stays where it is. Pure data: no three.js.
 */
(function (Rome) {
  'use strict';

  /** What a prop can be tied to. */
  const PARENTS = ['landmarks', 'footprints', 'statues', 'gates', 'tombs', 'props'];
  const REACH = { landmarks: 40, footprints: 25, statues: 15, gates: 25, tombs: 15, props: 1.5 }; // m from which each is offered
  const FAR = 400; // m from its middle that no building reaches
  const LEAST_LIFT = 0.03; // m; less is standing on the ground (as in ecs/systems/propedit.js)
  const TOL = 0.011; // m that rounding makes

  const round = (v) => Math.round(v * 100) / 100;
  const wrap = (deg) => ((deg % 360) + 360) % 360;
  const flat = (f) => f.type === 'plaza' || f.type === 'open';
  const ringOf = (rec) => (Array.isArray(rec.polygon) && rec.polygon.length > 2 ? rec.polygon : null);

  class Ties {
    constructor(plan) {
      this.plan = plan;
      this.ground = null; // where heights are read: set by the plan, and by render/props.js to the ground as it is drawn
      this._from = new WeakMap(); // record -> where it was before it first followed, so that a long drag adds up no rounding
    }

    /** What has `id`: { kind, rec }, or null. */
    find(id) {
      for (const kind of PARENTS) {
        const rec = this.plan._byId[kind] && this.plan._byId[kind].get(id);
        if (rec) return { kind, rec };
      }
      return null;
    }

    /** How an object stands: { x, z, h (degrees from north), y (its foot) }, or null. An outline is turned as the line from its first corner to the farthest. */
    pose({ kind, rec }) {
      const ground = this.ground, ring = kind === 'footprints' ? ringOf(rec) : null;
      if (ring) {
        const [x, z] = Rome.geom.centroid(ring), [px, pz] = ring[0];
        let far = 0, h = 0;
        for (const q of ring) {
          const d = Math.hypot(q[0] - px, q[1] - pz);
          if (d > far + 0.1) { far = d; h = (Math.atan2(q[0] - px, pz - q[1]) * 180) / Math.PI; }
        }
        return { x: round(x), z: round(z), h: round(wrap(h)), y: Number.isFinite(rec.level) ? rec.level : ground.heightAt(x, z) };
      }
      if (!Rome.schema.isPoint(rec.position)) return null;
      const [x, z] = rec.position;
      return { x, z, h: rec.headingDeg || 0, y: ground.heightAt(x, z) + (rec.lift || 0) };
    }

    /** Can `rec` be tied to the object `id`? Not to itself, nor to what is tied to it. */
    can(rec, id) {
      for (let at = id, n = 0; at && n < 50; n++) {
        if (at === rec.id) return false;
        const p = this.find(at);
        if (!p) return n > 0;
        at = p.kind === 'props' ? p.rec.on : null;
        if (!at) return true;
      }
      return false;
    }

    /** Writes down how the object of `rec` stands now. To be called after the prop was tied, moved, turned or raised. */
    stamp(rec) {
      if (rec.on && !this.can(rec, rec.on) && this.find(rec.on)) delete rec.on;
      if (!rec.on) { delete rec.on; delete rec.onAt; return; }
      const found = this.find(rec.on), p = found && this.ground && this.pose(found);
      if (!p) return;
      rec.onAt = [p.x, p.z, p.h];
      if (rec.lift) rec.onAt.push(round(this.ground.heightAt(rec.position[0], rec.position[1]) + rec.lift - p.y));
    }

    /** Puts every tied prop where its object has it; returns the records that changed. */
    settle() {
      const done = new Set(), poses = new Map(), moved = [];
      if (!this.ground) return moved;
      const one = (rec) => {
        if (!rec.on || done.has(rec)) return;
        done.add(rec);
        const found = this.find(rec.on);
        if (!found || !Rome.schema.isPoint(rec.position)) return;
        if (found.kind === 'props') one(found.rec); // a lamp on a table in a temple
        if (!poses.has(found.rec)) poses.set(found.rec, this.pose(found));
        const p = poses.get(found.rec), at = rec.onAt;
        if (!p) return;
        if (!Array.isArray(at) || !at.slice(0, 3).every(Number.isFinite)) this.stamp(rec);
        else if (this._follow(rec, p)) moved.push(rec);
      };
      for (const rec of this.plan.records('props')) one(rec);
      return moved;
    }

    _follow(rec, p) {
      const at = rec.onAt, still = at[0] === p.x && at[1] === p.z && at[2] === p.h, sig = () => JSON.stringify([rec.position, rec.headingDeg, rec.onAt]);
      const up = at.length > 3 ? at[3] : null;
      if (still && up === null) return false;
      const was = still ? '' : sig(), lifted = rec.lift;
      if (!still) {
        let f = this._from.get(rec);
        if (!f || f.sig !== sig()) this._from.set(rec, (f = { at: at.slice(), position: rec.position.slice(), heading: rec.headingDeg || 0 }));
        const by = p.h - f.at[2], a = (by * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = f.position[0] - f.at[0], z = f.position[1] - f.at[1];
        rec.position = [round(p.x + x * c - z * s), round(p.z + x * s + z * c)];
        const h = round(wrap(f.heading + by));
        if (h) rec.headingDeg = h; else delete rec.headingDeg;
        rec.onAt = [p.x, p.z, p.h].concat(up === null ? [] : [up]);
        f.sig = sig();
      }
      if (up !== null) {
        const lift = round(p.y + up - this.ground.heightAt(rec.position[0], rec.position[1]));
        if (Math.abs(lift - (rec.lift || 0)) > TOL) { if (Math.abs(lift) < LEAST_LIFT) delete rec.lift; else rec.lift = lift; }
      }
      return rec.lift !== lifted || (!still && sig() !== was);
    }

    /** How many props go with the object `id`, those on its props too. */
    count(id) {
      let n = 0;
      for (const rec of this.plan.records('props')) if (rec.on === id && rec.id !== id) n += 1 + this.count(rec.id);
      return n;
    }

    /** Objects were given another id when they were saved: { old: new }. Returns whether a prop named one. */
    renamed(ids) {
      let any = false;
      for (const rec of this.plan.records('props')) if (ids[rec.on]) { rec.on = ids[rec.on]; any = true; }
      return any;
    }

    /** The objects that a prop at [x, z] could be tied to, the building it stands in first, then by distance: [{ id, kind, rec, d }], d = 0 inside. */
    near(x, z, rec) {
      const list = [];
      const boxes = (l) => {
        if (!Rome.foundations || Math.hypot(l.position[0] - x, l.position[1] - z) > Rome.foundations.reach(l) + REACH.landmarks) return Infinity;
        let d = Infinity;
        for (const [x0, z0, x1, z1] of Rome.foundations.cover(l)) d = Math.min(d, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
        return d;
      };
      for (const kind of PARENTS) {
        for (const r of this.plan.records(kind) || []) {
          const ring = kind === 'footprints' ? ringOf(r) : null, c = ring ? ring[0] : r.position;
          if (r === rec || !Rome.schema.isPoint(c) || Math.hypot(c[0] - x, c[1] - z) > FAR) continue;
          let d = Math.hypot(c[0] - x, c[1] - z);
          if (ring) d = Rome.geom.pointInRing(x, z, ring) ? 0 : ring.reduce((m, p, i) => Math.min(m, Rome.geom.distToSegment(x, z, p, ring[(i + 1) % ring.length]).d), Infinity);
          else if (kind === 'landmarks') d = Math.min(d, boxes(r));
          if (d > REACH[kind] || (rec && !this.can(rec, r.id))) continue;
          list.push({ id: r.id, kind, rec: r, d, rank: (d ? 1 : 0) + (ring && flat(r) ? 0.5 : 0) });
        }
      }
      return list.sort((a, b) => a.rank - b.rank || a.d - b.d);
    }

    /** The building that [x, z] is in: the record of a monument or a plain building, or null. */
    house(x, z) {
      const [first] = this.near(x, z).filter((o) => o.rank === 0 && (o.kind === 'landmarks' || o.kind === 'footprints'));
      return first ? first.rec : null;
    }
  }

  Rome.Ties = Ties;
})(window.Rome);
