/**
 * GradeLegend: what the evidence colours mean, at the left while they are switched on (G, ProvenanceOverlaySystem in
 * ecs/systems/world.js). The colours and the words are those of GRADES in plan/schema.js, best evidence first.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const { GRADES } = Rome.schema;

  class GradeLegend {
    /** `root` is the empty #grade-legend element. */
    constructor(root, game) {
      this.root = root;
      this.game = game;
      root.append(el('b', null, 'How sure is this?'), ...Object.values(GRADES).map((g) => this._row(g)),
        el('small', null, 'The grade is for the place and the ground plan. Heights and decoration are often estimates. The bare ground, the river, trees and people have no grade.'));
    }

    /** Follows the game; called a few times a second. */
    sync() {
      this.root.hidden = !this.game.overlay.active;
    }

    _row(grade) {
      const row = el('p'), chip = el('i', null, grade.label), text = el('span');
      chip.style.backgroundColor = grade.color;
      text.append(el('b', null, grade.name), el('span', null, grade.about));
      row.append(chip, text);
      return row;
    }
  }

  Rome.GradeLegend = GradeLegend;
})(window.Rome);
