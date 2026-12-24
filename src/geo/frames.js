/**
 * Coordinate frames (see Extended-readme.md "Frames").
 *
 *   World       metres. +X east, -Z north, +Y up. Origin at the anchor.
 *   Geographic  WGS84 latitude and longitude in degrees.
 *   Wall        metres across the marble wall of one fragment group, u to the
 *               right and v up, before the group's fit is applied.
 *
 * Plan data is always stored in world metres. The other frames exist so that
 * surveys and fragment tracings can be typed in as published.
 */
(function (Rome) {
  'use strict';

  const A = 6378137.0; // WGS84 semi-major axis
  const E2 = 0.00669437999014; // WGS84 first eccentricity squared
  const RAD = Math.PI / 180;

  /** Metres per degree of latitude and longitude at the anchor. */
  function metresPerDegree(anchor) {
    const s = Math.sin(anchor.lat * RAD);
    const w = Math.sqrt(1 - E2 * s * s);
    const meridional = (A * (1 - E2)) / (w * w * w);
    const normal = A / w;
    return { north: meridional * RAD, east: normal * Math.cos(anchor.lat * RAD) * RAD };
  }

  function hasAnchor(anchor) {
    return !!anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lon);
  }

  /** Local tangent-plane conversion. Good to a few centimetres over the map. */
  function geoToWorld(anchor, lat, lon) {
    const m = metresPerDegree(anchor);
    return [(lon - anchor.lon) * m.east, -(lat - anchor.lat) * m.north];
  }

  function worldToGeo(anchor, x, z) {
    const m = metresPerDegree(anchor);
    return [anchor.lat - z / m.north, anchor.lon + x / m.east];
  }

  /**
   * Fragment-group fit: scale the wall position to ground metres, rotate it
   * clockwise (seen from above) by `fit.rotationDeg`, then shift by (dx, dz).
   * At rotation 0 the wall's "up" is world north.
   */
  function wallToWorld(fit, scale, u, v) {
    const r = (fit.rotationDeg || 0) * RAD;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const e = u * scale;
    const n = v * scale;
    const east = e * c + n * s;
    const north = -e * s + n * c;
    return [east + (fit.dx || 0), -north + (fit.dz || 0)];
  }

  function worldToWall(fit, scale, x, z) {
    const r = (fit.rotationDeg || 0) * RAD;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const east = x - (fit.dx || 0);
    const north = -(z - (fit.dz || 0));
    return [(east * c - north * s) / scale, (east * s + north * c) / scale];
  }

  /** Compass heading in degrees (0 north, 90 east) of a world direction. */
  function headingDeg(dx, dz) {
    return ((Math.atan2(dx, -dz) / RAD) % 360 + 360) % 360;
  }

  Rome.frames = { hasAnchor, geoToWorld, worldToGeo, wallToWorld, worldToWall, headingDeg };
})(window.Rome);
