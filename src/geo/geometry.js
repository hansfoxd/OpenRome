/** 2D helpers on [x, z] points in world metres. No three.js here. */
(function (Rome) {
  'use strict';

  /** Shoelace area. Positive when the ring runs clockwise seen from above. */
  function signedArea(ring) {
    let a = 0;
    for (let i = 0, n = ring.length; i < n; i++) {
      const p = ring[i];
      const q = ring[(i + 1) % n];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function centroid(points) {
    let x = 0;
    let z = 0;
    for (const p of points) {
      x += p[0];
      z += p[1];
    }
    const n = points.length || 1;
    return [x / n, z / n];
  }

  function boundingRadius(points, centre) {
    let r = 0;
    for (const p of points) r = Math.max(r, Math.hypot(p[0] - centre[0], p[1] - centre[1]));
    return r;
  }

  function pointInRing(x, z, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) {
        inside = !inside;
      }
    }
    return inside;
  }

  /** Distance from a point to segment a-b, and the position along it (0..1). */
  function distToSegment(x, z, a, b) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len2 = dx * dx + dz * dz;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2));
    return { d: Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz)), t };
  }

  /** True if any two non-adjacent edges of the ring cross. */
  function selfIntersects(ring) {
    const n = ring.length;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const c = ring[j];
        const d = ring[(j + 1) % n];
        if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return true;
      }
    }
    return false;
  }

  /** Length of an open line of points. */
  function pathLength(points) {
    let d = 0;
    for (let i = 0; i < points.length - 1; i++) {
      d += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    }
    return d;
  }

  /** The point at distance `d` along an open line of points, clamped to its ends. */
  function pointAlong(points, d) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= len && len > 0) return [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len];
      d -= len;
    }
    return points[points.length - 1].slice();
  }

  /** Sorts a short list of numbers upwards, in place: the crossings of a scanline, two or four as a rule, for which `sort` costs more than all the rest. */
  function ascending(xs) {
    for (let i = 1; i < xs.length; i++) {
      const x = xs[i];
      let j = i - 1;
      while (j >= 0 && xs[j] > x) { xs[j + 1] = xs[j]; j--; }
      xs[j + 1] = x;
    }
    return xs;
  }

  /**
   * Where streets run through models: { position, half } of every passage of the landmarks. An arch has one in its
   * middle, or those its `passageAt` lists, in metres to the right along its width.
   */
  function passages(landmarks) {
    const out = [];
    for (const l of landmarks) {
      if (!(l.passageHalf > 0) || !Rome.schema.isPoint(l.position)) continue;
      const h = ((l.headingDeg || 0) * Math.PI) / 180;
      for (const s of Array.isArray(l.passageAt) ? l.passageAt : [0]) {
        out.push({ position: [l.position[0] + Math.cos(h) * s, l.position[1] + Math.sin(h) * s], half: l.passageHalf });
      }
    }
    return out;
  }

  /** The four corners of a rectangle `across` by `deep` m round `position`, turned to `headingDeg`: front left, front right, back right, back left. */
  function turnedRect(position, across, deep, headingDeg) {
    const h = ((headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
      const x = (i * across) / 2, z = (j * deep) / 2;
      return [position[0] + x * c - z * s, position[1] + x * s + z * c];
    });
  }

  Rome.geom = {
    signedArea, centroid, boundingRadius, pointInRing, distToSegment, selfIntersects, pathLength, pointAlong, ascending, passages, turnedRect,
  };
})(window.Rome);
