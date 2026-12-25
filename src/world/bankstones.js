/**
 * The boundary stones of the Tiber: inscribed slabs that marked off the public bank from private ground, set up again and again from
 * 54 BC on. About ninety survive. Each names who set it and gives the straight line to the next one in feet; here that
 * is the true distance between the two in the game. A derived source (plan/derived.js, 'late'), so they keep off whatever stands on the ground;
 * the letters are a text of world/writing.js. Where each stood is estimated, grade D.
 */
(function (Rome) {
  'use strict';

  const settings = {
    every: 58, far: 200,        // m of bank to one stone, about, for Rome's own gaps differ; a next one farther than `far` is not named
    inland: [1.4, 2.4, 3.6, 5, 6.5, 9.7], // tried one after the other, m from the edge of the river
    quay: [7.8, 6.8, 9.7], // the same behind a quay, clear of the paving and of those who work there
    shift: [0, 6, -6, 12, -12, 18, -18], // and so far along the bank
    low: 0.6,         // m over the water at least
    size: [0.74, 0.27, 1.5], // width, depth, height
    foot: 0.2957,     // a Roman foot, m
  };

  /** The four settings whose stones are told apart: the lines before the distance, what they mean, share, lean. */
  const SETS = [
    { w: 2, la: ['M VALERIVS M F MESSALLA', 'P SERVILIVS C F ISAVRICVS', 'CENS', 'EX S C TERMIN'], next: 'PROX CIPP PED', en: 'The censors Marcus Valerius Messalla and Publius Servilius Isauricus fixed the boundary by decree of the Senate.', like: 'the banks of the Tiber, 54 BC, CIL VI 31540', lean: 0.07 },
    { w: 3, la: ['C ASINIVS C F GALLVS', 'C MARCIVS C F CENSORINVS', 'COS', 'EX S C TERMIN'], next: 'R R PROX CIPP PED', en: 'The consuls Gaius Asinius Gallus and Gaius Marcius Censorinus fixed the boundary by decree of the Senate.', like: 'the banks of the Tiber, 8 BC, CIL VI 31541', lean: 0.05 },
    { w: 3, la: ['IMP CAESAR DIVI F', 'AVGVSTVS', 'PONTIFEX MAXIMVS', 'EX S C TERMINAVIT'], next: 'R R PROX CIPP PED', en: 'The emperor Augustus, son of the deified Caesar, chief priest, fixed the boundary by decree of the Senate.', like: 'the banks of the Tiber, 7 BC, CIL VI 31542', lean: 0.04 },
    { w: 2, la: ['EX AVCTORITATE', 'IMP NERVAE TRAIANI AVG', 'TI IVLIVS FEROX CVRATOR', 'ALVEI ET RIPARVM TIBERIS', 'ET CLOACARVM VRBIS', 'TERMINAVIT RIPAM'], next: 'R R PROX CIPP P', en: 'On the authority of the emperor Trajan, Tiberius Julius Ferox, keeper of the bed and banks of the Tiber and of the sewers of the city, fixed the boundary of the bank.', like: 'the banks of the Tiber, AD 101, CIL VI 31549', lean: 0.02 },
  ];

  const hash = (n) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
  const roman = (n) => [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((out, [v, s]) => { while (n >= v) { out += s; n -= v; } return out; }, '');

  function index(plan, ground) {
    const pieces = [], standins = new Map(), S = settings, river = Rome.river && Rome.river.build(plan, ground);
    if (!river || !river.axes.length) return { pieces, cover: [], standins };
    const block = Rome.surrounds.blockers(plan), A = river.axes[0], H = (x, z) => ground.heightAt(x, z);
    const quays = new Set(((plan.derivedSources && plan.derivedSources.quays && plan.derivedSources.quays.shapes) || []).map((q) => q.ring));
    /** Is the ground round (x, z) taken? The open side of a quay and a garden by the river are not. */
    const taken = (x, z, r) => block.near(x - r, z - r, x + r, z + r).some((e) => !quays.has(e.ring) && !(e.rec && e.rec.type === 'open')
      && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some((d) => (e.ring ? Rome.geom.pointInRing(x + d[0], z + d[1], e.ring) : x + d[0] >= e.x0 && x + d[0] <= e.x1 && z + d[1] >= e.z0 && z + d[1] <= e.z1)));
    const place = (s, side) => {
      for (const ds of S.shift) for (const m of Rome.river.quayAt(river, 0, s + ds, side, 2) ? S.quay : S.inland) {
        const o = A.bank(s + ds, side), p = A.at(s + ds, side * (o + m)), q = A.at(s + ds, side * (o + m + 1)), n = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(n[0], n[1]) || 1, y = H(p[0], p[1]);
        if (!(y > river.surface + S.low) || Math.abs(H(q[0], q[1]) - y) > 0.7) continue;
        if (taken(p[0], p[1], 0.55)) continue;
        return { x: p[0], z: p[1], y, n: [n[0] / l, n[1] / l], s: s + ds };
      }
      return null;
    };
    for (const side of [1, -1]) {
      const list = [];
      for (let s = 30, i = 0; s < A.L - 20; i++) {
        const p = place(s, side);
        if (p && (!list.length || Math.hypot(p.x - list[list.length - 1].x, p.z - list[list.length - 1].z) > S.every * 0.4)) list.push(p);
        s += S.every * (0.75 + 0.5 * hash(i + side * 40));
      }
      list.forEach((p, i) => {
        const to = list[i + 1], next = to && Math.hypot(to.x - p.x, to.z - p.z) < S.far ? to : null, r = hash(i * 3.7 + side * 11), all = SETS.reduce((t, e) => t + e.w, 0);
        if (plan.built && !plan.built(p.x, p.z)) return;
        let k = 0;
        for (let t = r * all; k < SETS.length - 1 && t >= SETS[k].w; k++) t -= SETS[k].w;
        const e = SETS[k], feet = next ? Math.round(Math.hypot(next.x - p.x, next.z - p.z) / S.foot) : 0;
        const entry = { k: 'b', la: feet ? e.la.concat(e.next + ' ' + roman(feet)) : e.la, en: e.en + (feet ? ' In a straight line to the next stone: ' + feet + ' feet.' : ''), like: e.like };
        const id = 'bankstone-' + (side > 0 ? 'l' : 'r') + i, col = plan.chunkCol(p.x), row = plan.chunkRow(p.z);
        pieces.push({ id, col, row, record: { id }, items: [Object.assign(p, { entry, lean: (hash(i * 5.3 + side) - 0.5) * 2 * e.lean, turn: (hash(i * 7.9 + side) - 0.5) * 0.3 })], sig: Math.round(p.x * 100) * 31 + Math.round(p.z * 100) * 7 + feet + k });
        standins.set(id, { id, kind: 'bankstone', title: 'Boundary stone of the Tiber', category: 'river', description: 'It marks where the public bank ends and private ground begins. Walk up to it to read it.', grade: 'D', sourceIds: [] });
      });
    }
    return { pieces, cover: [], standins };
  }

  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid, [w, d, h] = settings.size, key = surf('travertine');
    mb.solid = true;
    mb.owner('bankstones', piece.record.id);
    for (const it of piece.items) {
      const c = Math.cos(it.turn), s = Math.sin(it.turn), f = [it.n[0] * c - it.n[1] * s, it.n[1] * c + it.n[0] * s], r = [f[1], -f[0]]; // f: out of the inscribed face, to the land; r: to the reader's right
      const P = (u, v, y) => { const q = u + it.lean * y; return [it.x + r[0] * q + f[0] * v, it.y + y, it.z + r[1] * q + f[1] * v]; };
      const line = [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, h * 0.86], [w * 0.3, h * 0.96], [0, h], [-w * 0.3, h * 0.96], [-w / 2, h * 0.86]]; // upright, with a rounded head
      const tri = (a, b, e, n) => mb.tri(a, b, e, n[0], n[1], n[2], key, grade);
      for (const [v, g] of [[d / 2, 1], [-d / 2, -1]]) for (let i = 1; i + 1 < line.length; i++) {
        const a = P(line[0][0], v, line[0][1]), b = P(line[i][0], v, line[i][1]), e = P(line[i + 1][0], v, line[i + 1][1]), n = [f[0] * g, 0, f[1] * g];
        if (g > 0) tri(a, b, e, n); else tri(a, e, b, n);
      }
      for (let i = 1; i < line.length; i++) {
        const a = line[i], b = line[(i + 1) % line.length], du = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(du, dy) || 1, n = [(r[0] * dy) / l, -du / l, (r[1] * dy) / l];
        tri(P(a[0], d / 2, a[1]), P(a[0], -d / 2, a[1]), P(b[0], -d / 2, b[1]), n);
        tri(P(a[0], d / 2, a[1]), P(b[0], -d / 2, b[1]), P(b[0], d / 2, b[1]), n);
      }
      if (mb.text) mb.text(Rome.writing.onWall(it.entry, P(0, d / 2 + 0.006, h * 0.6), f, w * 0.88, h * 0.5));
    }
    mb.solid = solid;
  }

  Rome.bankstones = { phase: 'late', index, draw, settings };
  if (Rome.derived) Rome.derived.register('bankstones', Rome.bankstones, 'farms');
})(window.Rome);
