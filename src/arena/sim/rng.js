/** Seeded random numbers (mulberry32), so a bout or a hunt can be replayed and checked from its seed. (Own copy: the modes share no code.) */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  class Rng {
    constructor(seed) { this.s = (seed >>> 0) || 0x9e3779b9; }
    next() {
      let t = (this.s += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(a, b) { return a + (b - a) * this.next(); }
    pick(arr) { return arr[Math.floor(this.next() * arr.length) % arr.length]; }
    chance(p) { return this.next() < p; }
    shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  }
  C.Rng = Rng;
})(window.Rome);
