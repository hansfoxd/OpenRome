/**
 * The road kinds in one table. Everything that behaves differently by kind of road reads
 * it: the footway width (plan/roadnet.js), what the paving draws (world/roads.js) and the street-edge fill
 * (world/edgefill.js). A new kind, or a change to one, is made here. The names must equal `ROAD_KINDS` in
 * plan/schema.js (`node tools/check.js` tests it).
 *
 *   draw      what the carriageway draws: `edges` worn margins of earth along a footpath, `tracks` worn wheel tracks, `stones` stepping stones, `steps` treads
 *             and risers where it is steep, `drain` a drain channel, `ditch` loose shoulders and a ditch edge,
 *             `ruts` earth ruts, `worn` no surface of its own but ruts in the ground it crosses (world/tracks.js), `stairs` a public stairway (K01i): higher steps, travertine risers and landings
 *   footway   width of the raised footway on each side, m, from the street's width (0: none)
 *   unpaved   gravel or earth: no kerb, and the fill beside it is bare ground
 *   alley     a service lane: the fill keeps it clear of porticoes and shop rows
 *   backs     no house has its front on it (plan/blocks.js): they face the streets and lanes round it
 *   grand     the processional street: plain frontages
 *   arcaded   the paved state roads, which carry arcades beside them in the fill
 *   surface   what the carriageway is paved with when the record names no paving: `gravel` or `earth`
 *             (blank: basalt)
 *   small     paved with the small stones of the lanes, not the great blocks of the streets, up to this width, m (0: never)
 *   width     the width a new road of this kind is drawn with in the game, m (default 5)
 *   rural     a country lane (K01j): the farmland is not counted as built up for it, and no statues, regular carts or stepping stones stand or go there
 *   ashlar    frontages and walls beside it are travertine, not tufa
 *   unseen    nothing is drawn of it and it covers no ground: only a way that people take (K01h)
 */
(function (Rome) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** A vicus: 0.9 to 2 m, 0.15 of the width; none on a lane under 3.4 m. */
  const standard = (w) => (w < 3.4 ? 0 : clamp(w * 0.15, 0.9, 2));
  const none = () => 0;

  const TABLE = {
    vicus: { draw: { tracks: true, stones: true }, footway: standard, ashlar: true, small: 4 },
    angiportus: { draw: { tracks: false, stones: true, drain: true }, footway: none, alley: true, small: 99 },
    via_publica: { draw: { tracks: true, stones: false }, footway: (w) => (w < 3.4 ? 0 : w >= 7 ? 1.5 : 1.2), arcaded: true, ashlar: true },
    via_monumentalis: { draw: { tracks: false, stones: false }, footway: (w) => (w < 3.4 ? 0 : clamp(w * 0.2, 1.2, 5)), grand: true, arcaded: true, ashlar: true },
    clivus: { draw: { tracks: true, stones: false, steps: true }, footway: standard, ashlar: true },
    scalae: { draw: { tracks: false, stones: false, steps: true, stairs: true }, footway: none, alley: true, backs: true, ashlar: true, width: 4 },
    glareata: { draw: { tracks: false, stones: false, ditch: true }, footway: none, unpaved: true },
    terrena: { draw: { tracks: false, stones: false, ruts: true }, footway: none, unpaved: true },
    // A rural road (K01j; via vicinalis): the unpaved lane that joins the farms to the great roads.
    vicinalis: { draw: { tracks: false, stones: false, worn: true }, footway: none, unpaved: true, alley: true, backs: true, rural: true, surface: 'earth', width: 3 },
    // A path drawn by hand (K01g): narrow, no footways, gravel unless the record says otherwise, and the fill
    // beside it is bare ground kept clear of porticoes and shop rows.
    footpath: { draw: { tracks: false, stones: false, edges: true }, footway: none, unpaved: true, alley: true, surface: 'gravel', width: 2 },
    // A route through a square (K01h; iter, the right to pass on foot): the square's own paving runs on over it.
    iter: { draw: { tracks: false, stones: false }, footway: none, unpaved: true, alley: true, unseen: true },
  };
  const FLAGS = { unpaved: false, alley: false, backs: false, grand: false, arcaded: false, ashlar: false, unseen: false, rural: false, surface: '', small: 0, width: 5 };
  for (const k of Object.keys(TABLE)) TABLE[k] = Object.assign({ name: k }, FLAGS, TABLE[k]);

  /** Whether street record `rec` is plain earth, a rural road or a path whose paving is given as `terrena`: nothing is laid, world/tracks.js wears its ruts, or the path, into the ground. */
  function worn(rec) {
    return of(rec.kind).draw.worn ? !rec.paving || rec.paving === 'terrena' : rec.kind === 'footpath' && rec.paving === 'terrena';
  }

  /** The row of `kind`; a record with no kind is a vicus. */
  function of(kind) {
    return TABLE[kind] || TABLE.vicus;
  }

  Rome.roadkinds = { worn, TABLE, names: Object.keys(TABLE), of };
})(window.Rome);
