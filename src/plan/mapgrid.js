/**
 * MapGrid: the grid in which a part of the city is chosen (ui/start.js) and built (CityPlan). A square is one tile of the
 * ground, SIDE chunks across, so the ground, the chunks and what is generated inside are the same as in the whole city.
 * A square is named by its key 'column,row', counted from the north-west corner of the map.
 */
(function (Rome) {
  'use strict';

  const SIDE = 4; // chunks

  /** The grid of a plan's `config`: { size, cols, rows, minX, minZ }, metres. */
  function grid(config) {
    const b = config.bounds, size = config.chunkSize * SIDE;
    return { size, minX: b.minX, minZ: b.minZ, cols: Math.ceil((b.maxX - b.minX) / size - 1e-6), rows: Math.ceil((b.maxZ - b.minZ) / size - 1e-6) };
  }

  /** The keys of the squares for which `test(column, row)` holds. */
  function where(config, test) {
    const g = grid(config), out = [];
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) if (test(i, j)) out.push(i + ',' + j);
    return out;
  }

  /** The squares that reach within `limit` metres of the origin (the Forum Romanum), each way; 0 for all. */
  function within(config, limit) {
    const g = grid(config), near = (min, i) => min + i * g.size < limit && min + (i + 1) * g.size > -limit;
    return where(config, (i, j) => !limit || (near(g.minX, i) && near(g.minZ, j)));
  }

  /** Those of `keys` that are on the map, once each and in the grid's order. */
  function valid(config, keys) {
    const set = new Set(Array.isArray(keys) ? keys : []);
    return where(config, (i, j) => set.has(i + ',' + j));
  }

  Rome.mapGrid = { SIDE, grid, where, within, valid };
})(window.Rome);
