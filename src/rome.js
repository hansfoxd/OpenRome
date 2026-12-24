/**
 * Root namespace. Every script in the project is a classic script that adds
 * to `Rome`, so the game runs from file:// with no server and no build.
 *
 * Plan data files (data/city/*.js) call `Rome.data.define(name, value)`.
 */
(function (global) {
  'use strict';

  const Rome = (global.Rome = global.Rome || {});
  const store = Object.create(null);

  Rome.data = {
    define(name, value) {
      store[name] = value;
    },
    get(name) {
      return store[name];
    },
    /** The names of everything that was defined. */
    names() {
      return Object.keys(store);
    },
    /** Deep copy of everything that was defined, keyed by file name; without the models and saved districts ('model/…', 'district/…'), which nobody edits. */
    snapshot() {
      return JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(store).filter(([name]) => !name.includes('/')))));
    },
  };
})(window);
