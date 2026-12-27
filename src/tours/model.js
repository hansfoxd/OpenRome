/**
 * What a guided tour is. Pure data and mathematics: no page, no three.js, so tools/tours_check.js runs it too.
 *
 * A tour: { id, name, about, by, items: [...] }. Everything on the timeline is an item: { n (its number, one of its own in the tour), track,
 * t (s from the start), d (s it lasts) } and the fields of its track in TRACKS. Lengths are metres, angles degrees from north, `y` metres
 * above the sea like the heights of the terrain.
 *
 * The flight is worked out once by `Flight` from the camera items and asked for any moment with `at(t)`.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});

  const DEG = Math.PI / 180;
  const LEAST = 0.2; // s, the shortest thing on the timeline, and the time between two camera points

  /**
   * The tracks from top to bottom. `make` gives the fields a new item starts with; `span: false` is for what happens at one moment;
   * `point: true` for the camera, whose length is how long it stays.
   */
  const TRACKS = [
    { id: 'camera', title: 'Camera', one: 'Camera point', point: true, make: { d: 0, pos: [0, 0, 0], yaw: 0, pitch: 0, zoom: 1, join: 'glide' } },
    { id: 'text', title: 'Text', one: 'Text', make: { d: 8, title: '', text: '', place: 'low' } },
    { id: 'names', title: 'Names', one: 'Name', make: { d: 6, text: '' } },
    { id: 'glow', title: 'Highlights', one: 'Highlight', make: { d: 5, on: '' } },
    { id: 'props', title: 'Props', one: 'Prop', make: { d: 10, type: 'crate', position: [0, 0], lift: 0, headingDeg: 0, scale: 1, enter: 'grow' } },
    { id: 'mouths', title: 'Mouths', one: 'Mouth', make: { d: 4, who: 0, mouth: 'talk' } }, // what one of the people among the props does with the mouth
    { id: 'games', title: 'Games', one: 'Games', make: { d: 30, show: 'race', from: 0, seed: 1 } },
    { id: 'sound', title: 'Sound', one: 'Sound', span: false, make: { d: 0, role: 'city.coin', level: 1 } },
    { id: 'light', title: 'Light', one: 'Time and weather', span: false, make: { d: 0, hour: 10, weather: 'clear' } },
    { id: 'evidence', title: 'Evidence', one: 'Evidence colours', make: { d: 10 } }, // the city in the colours of its grades, with what they mean
    { id: 'flats', title: 'Flats only', one: 'Stretch with flats', make: { d: 20 } }, // passed over where there are no flats to climb to: switched off, or on a phone
  ];
  const SHOWS = ['race', 'fights', 'killing']; // what render/games.js can show
  const trackOf = (id) => TRACKS.find((k) => k.id === id) || null;

  /** How a camera point is reached: in one movement from the one before, at once, or through black. */
  const JOINS = [['glide', 'Glide'], ['cut', 'Cut'], ['fade', 'Through black']];
  const FADE = 0.7; // s to black, and as long out of it

  // ------------------------------------------------------------------ reading

  const num = Number.isFinite;
  const list = (v, n) => Array.isArray(v) && v.length === n && v.every(num);
  const isWay = (v) => typeof v === 'string' && /^[a-z]{2,20}$/.test(v); // a key of WAYS in render/mouths.js; one it does not know is a mouth at rest
  const round = (v, k) => Math.round(v * k) / k;
  const end = (i) => i.t + (i.d || 0);
  const lengthOf = (tour) => tour.items.reduce((m, i) => Math.max(m, end(i)), 0);
  const inOrder = (items) => items.sort((a, b) => a.t - b.t || a.n - b.n);
  const onTrack = (tour, track) => inOrder(tour.items.filter((i) => i.track === track));

  /** An item as it is kept, from what a file holds, or null if it is none. Unknown fields are left out, missing ones filled in. */
  function cleanItem(raw) {
    const k = raw && trackOf(raw.track);
    if (!k || !num(raw.t)) return null;
    const i = { n: raw.n, track: k.id, t: round(Math.max(0, raw.t), 100), d: k.span === false ? 0 : round(Math.max(0, num(raw.d) ? raw.d : k.make.d), 100) };
    if (!k.point && k.span !== false) i.d = Math.max(LEAST, i.d);
    const text = (key, most) => { i[key] = String(raw[key] === undefined ? k.make[key] || '' : raw[key]).slice(0, most); };
    const number = (key, lo, hi, step) => { i[key] = round(Math.min(hi, Math.max(lo, num(raw[key]) ? raw[key] : k.make[key])), step || 100); };
    const place = () => { if (typeof raw.on === 'string' && raw.on) i.on = raw.on.slice(0, 60); else if (list(raw.at, 3)) i.at = raw.at.map((v) => round(v, 100)); if (num(raw.up)) i.up = round(raw.up, 10); };
    if (k.id === 'camera') {
      if (!list(raw.pos, 3)) return null;
      i.pos = raw.pos.map((v) => round(v, 100));
      number('yaw', -36000, 36000, 10); number('pitch', -89, 89, 10); number('zoom', 0.6, 6, 100);
      i.join = JOINS.some((j) => j[0] === raw.join) ? raw.join : 'glide';
      if (raw.stop) i.stop = true;
      place();
    } else if (k.id === 'text') {
      text('title', 120); text('text', 2000);
      i.place = raw.place === 'middle' ? 'middle' : 'low';
    } else if (k.id === 'names') { text('text', 120); place(); if (!i.on && !i.at) return null; }
    else if (k.id === 'glow') { text('on', 60); }
    else if (k.id === 'props') {
      if (!list(raw.position, 2)) return null;
      text('type', 60);
      i.position = raw.position.map((v) => round(v, 100));
      number('lift', -50, 300); number('headingDeg', -3600, 3600, 10); number('scale', 0.1, 20);
      i.enter = raw.enter === 'now' ? 'now' : 'grow';
      if (num(raw.look)) i.look = Math.round(raw.look);
      if (raw.burns === 'dark') i.burns = 'dark';
      if (num(raw.drop)) i.drop = raw.drop;
      if (isWay(raw.mouth)) i.mouth = raw.mouth;
      const way = Array.isArray(raw.way) ? raw.way.filter((p) => list(p, 2)).map((p) => p.map((v) => round(v, 100))) : [];
      if (way.length) i.way = way.slice(0, 60);
    } else if (k.id === 'mouths') { number('who', 0, 1e6, 1); i.mouth = isWay(raw.mouth) ? raw.mouth : k.make.mouth; }
    else if (k.id === 'games') { i.show = SHOWS.includes(raw.show) ? raw.show : 'race'; number('from', 0, 600); number('seed', 0, 1e6, 1); }
    else if (k.id === 'sound') { text('role', 60); number('level', 0, 4); }
    else if (k.id === 'light') { number('hour', 0, 24); i.weather = ['clear', 'hazy', 'overcast', 'rain'].includes(raw.weather) ? raw.weather : 'clear'; }
    return i;
  }

  /** A tour as it is kept, or null. Every item has a number of its own afterwards. */
  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return null;
    const items = inOrder(raw.items.map(cleanItem).filter(Boolean)), used = new Set();
    let next = items.reduce((m, i) => Math.max(m, num(i.n) ? i.n : 0), 0) + 1;
    for (const i of items) { if (!num(i.n) || used.has(i.n)) i.n = next++; used.add(i.n); }
    const tour = { id: typeof raw.id === 'string' ? raw.id : '', name: String(raw.name || '').trim().slice(0, 80) || 'Tour without a name', about: String(raw.about || '').trim().slice(0, 600), by: String(raw.by || '').trim().slice(0, 80), items };
    if (raw.speech === true) tour.speech = true; // the people of the city are heard while it runs; most tours have it not
    return tour;
  }

  const nextNumber = (tour) => tour.items.reduce((m, i) => Math.max(m, i.n), 0) + 1;

  // ------------------------------------------------------------------ reading time

  const PACE = 15; // letters a second of someone who reads and looks at the city as well
  /** Seconds a text wants. */
  const readingTime = (i) => round(1.5 + ((i.title || '').length + (i.text || '').length) / PACE, 10);

  // ------------------------------------------------------------------ the flight

  /** The way one looks from `p` to `q`: [yaw, pitch] in radians. yaw 0 is north and grows towards east. */
  function towards(p, q) {
    const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2];
    return [Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z) || 1e-6)];
  }
  /** Angle `a` turned by whole circles to lie nearest to `b`. */
  const near = (a, b) => a + Math.round((b - a) / (2 * Math.PI)) * 2 * Math.PI;

  /** Between two points of a curve `h` s apart, with their speeds, at `u` from 0 to 1. */
  function hermite(p0, m0, p1, m1, h, u) {
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * h * m1;
  }
  /** The speed at a point between the speeds before and after it, so that the curve never swings past its points. */
  function between(v0, v1, h0, h1) {
    if (v0 * v1 <= 0) return 0;
    const a = 2 * h1 + h0, b = h1 + 2 * h0;
    return (a + b) / (a / v0 + b / v1);
  }

  class Flight {
    /** `target(item)`: the point [x, y, z] that a camera item looks at, or null if it looks along its own yaw and pitch. */
    constructor(items, target) {
      const K = (this.keys = items.map((i) => ({ item: i, t0: i.t, t1: i.t + (i.d || 0), p: i.pos, v: [0, 0, 0], zoom: i.zoom || 1, dz: 0, look: (target && target(i)) || null, turn: [0, 0] })));
      // One movement runs from a point that is cut to until the next cut. It starts and ends at rest.
      const joined = (k) => k > 0 && k < K.length && K[k].item.join === 'glide';
      K.forEach((k, i) => {
        k.first = !joined(i);
        k.rest = k.first || !joined(i + 1) || !!k.item.stop || k.t1 - k.t0 > 0.01;
        k.aim = k.look ? towards(k.p, k.look) : [(k.item.yaw || 0) * DEG, (k.item.pitch || 0) * DEG];
        if (!k.first) k.aim[0] = near(k.aim[0], K[i - 1].aim[0]);
      });
      K.forEach((k, i) => {
        if (k.rest) return;
        const a = K[i - 1], b = K[i + 1], h0 = Math.max(0.01, k.t0 - a.t1), h1 = Math.max(0.01, b.t0 - k.t1);
        const v0 = k.p.map((v, j) => (v - a.p[j]) / h0), v1 = k.p.map((v, j) => (b.p[j] - v) / h1);
        k.v = v0.map((v, j) => (v * h1 + v1[j] * h0) / (h0 + h1));
        // no faster than the slower side allows, or the curve would swing out
        const most = 2.2 * Math.min(Math.hypot(...v0), Math.hypot(...v1)), is = Math.hypot(...k.v);
        if (is > most) k.v = k.v.map((v) => (v * most) / is);
        k.dz = between((k.zoom - a.zoom) / h0, (b.zoom - k.zoom) / h1, h0, h1);
        k.turn = [0, 1].map((j) => between((k.aim[j] - a.aim[j]) / h0, (b.aim[j] - k.aim[j]) / h1, h0, h1));
      });
      // Whoever keeps their eyes on a thing while they pass it turns at the pace the passing asks for.
      for (const k of K) {
        if (!k.look || k.rest) continue;
        const e = 0.01, q = towards(k.p.map((v, j) => v + k.v[j] * e), k.look);
        k.turn = [(near(q[0], k.aim[0]) - k.aim[0]) / e, (q[1] - k.aim[1]) / e];
      }
      this.end = K.length ? K[K.length - 1].t1 : 0;
    }

    /** The place of time `t` among the points: the last that has begun, or 0. */
    index(t) {
      const K = this.keys;
      let lo = 0, hi = K.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (K[m].t0 <= t) lo = m; else hi = m - 1; }
      return lo;
    }

    /** The view at time `t`: { x, y, z, yaw, pitch (radians), zoom, k (index of the point behind it) }, or null for a tour without a camera. */
    at(t) {
      const K = this.keys;
      if (!K.length) return null;
      const i = this.index(t), a = K[i], b = K[i + 1];
      if (t <= a.t1 || !b || b.first) return { x: a.p[0], y: a.p[1], z: a.p[2], yaw: a.aim[0], pitch: a.aim[1], zoom: a.zoom, k: i };
      const h = Math.max(1e-3, b.t0 - a.t1), u = Math.min(1, (t - a.t1) / h);
      const p = [0, 1, 2].map((j) => hermite(a.p[j], a.v[j], b.p[j], b.v[j], h, u));
      let yaw, pitch;
      if (a.look && b.look && a.look.every((v, j) => Math.abs(v - b.look[j]) < 0.01)) { [yaw, pitch] = towards(p, a.look); yaw = near(yaw, a.aim[0] + (b.aim[0] - a.aim[0]) * u); }
      else {
        yaw = hermite(a.aim[0], a.turn[0], b.aim[0], b.turn[0], h, u);
        pitch = hermite(a.aim[1], a.turn[1], b.aim[1], b.turn[1], h, u);
      }
      return { x: p[0], y: p[1], z: p[2], yaw, pitch: Math.max(-1.55, Math.min(1.55, pitch)), zoom: Math.max(0.5, hermite(a.zoom, a.dz, b.zoom, b.dz, h, u)), k: i };
    }

    /** How dark the picture is at `t`, 0 to 1: before and after a point that is reached through black. */
    dark(t) {
      let dark = 0;
      for (const k of this.keys) if (k.item.join === 'fade' && k.t0 > 0) dark = Math.max(dark, 1 - Math.abs(t - k.t0) / FADE);
      return Math.max(0, dark);
    }

    /** The point that is cut to between two moments, or null. */
    cutBetween(from, to) {
      for (const k of this.keys) if (k.first && k.t0 > from && k.t0 <= to) return k;
      return null;
    }

    /** Metres flown from point `i` to the next. */
    metres(i) {
      const a = this.keys[i], b = this.keys[i + 1];
      if (!b || b.first) return 0;
      let sum = 0, was = a.p;
      for (let s = 1; s <= 12; s++) { const q = this.at(a.t1 + ((b.t0 - a.t1) * s) / 12), p = [q.x, q.y, q.z]; sum += Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]); was = p; }
      return sum;
    }
  }

  // ------------------------------------------------------------------ the other tracks

  /** Hour of the day and weather at `t` from the light items: the hour runs on from one to the next, forward. Null without any. */
  function lightAt(items, t) {
    if (!items.length) return null;
    let i = 0;
    while (i + 1 < items.length && items[i + 1].t <= t) i++;
    const a = items[i], b = items[i + 1];
    if (!b || t <= a.t) return { hour: a.hour, weather: a.weather };
    const run = (((b.hour - a.hour) % 24) + 24) % 24;
    return { hour: (a.hour + run * ((t - a.t) / Math.max(0.01, b.t - a.t))) % 24, weather: a.weather };
  }

  /** Where a prop is at `t`: { position, headingDeg }. One with a way walks it at an even pace while it is there, facing where it goes. */
  function propAt(i, t) {
    if (!i.way || !i.way.length) return { position: i.position, headingDeg: i.headingDeg || 0 };
    const pts = [i.position].concat(i.way), legs = pts.slice(1).map((p, k) => Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1])), all = legs.reduce((a, b) => a + b, 0);
    let left = Math.max(0, Math.min(1, (t - i.t) / Math.max(0.01, i.d))) * all, k = 0;
    while (k < legs.length - 1 && left > legs[k]) left -= legs[k++];
    const a = pts[k], b = pts[k + 1], u = legs[k] ? Math.min(1, left / legs[k]) : 1;
    const way = (n) => Math.atan2(pts[n + 1][0] - pts[n][0], -(pts[n + 1][1] - pts[n][1]));
    // it turns over the last and the first metre of a leg
    let h = way(k);
    const turn = Math.min(1.2, legs[k] / 2), rest = legs[k] - left;
    if (turn > 0.01 && k + 1 < legs.length && rest < turn) h += ((near(way(k + 1), h) - h) / 2) * (1 - rest / turn);
    else if (turn > 0.01 && k > 0 && left < turn) h += ((near(way(k - 1), h) - h) / 2) * (1 - left / turn);
    return { position: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], headingDeg: h / DEG + (i.headingDeg || 0) };
  }

  /** What the mouth of prop item `i` does at `t` (a key of WAYS in render/mouths.js): what the last of `mouths` that has begun says, else its own; '' as the prop has it. */
  function mouthAt(mouths, i, t) {
    let key = i.mouth || '';
    for (const q of mouths) if (q.who === i.n && t >= q.t && t < end(q)) key = q.mouth;
    return key;
  }

  /** The end of the stretch passed over at `t`, or null: `flats` says whether there are flats to climb to. */
  const passOver = (tour, t, flats) => { const i = flats ? null : tour.items.find((q) => q.track === 'flats' && t >= q.t && t < end(q)); return i ? end(i) : null; };

  /** The places one can leap to: the texts with a title. `flats` false: without those in a stretch that is passed over. */
  const chapters = (tour, flats = true) => onTrack(tour, 'text').filter((i) => i.title && passOver(tour, i.t, flats) === null).map((i) => ({ t: i.t, title: i.title }));

  const clock = (s, fine) => { const v = Math.max(0, s), m = Math.floor(v / 60), r = v - m * 60; return m + ':' + (fine ? (r < 10 ? '0' : '') + r.toFixed(1) : String(Math.floor(r)).padStart(2, '0')); };

  C.model = { TRACKS, JOINS, FADE, LEAST, trackOf, clean, cleanItem, end, lengthOf, onTrack, inOrder, nextNumber, readingTime, towards, lightAt, propAt, mouthAt, passOver, chapters, clock };
  C.Flight = Flight;
})(window.Rome);
