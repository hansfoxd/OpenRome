/**
 * SpeechLog: what people near by have said, in a list at the left over the coordinates, for a line that was gone before one had
 * read it. The newest stands at the foot. It hears everybody that SpeechSystem does (ecs/systems/speech.js), also those behind
 * one's back. It is off until it is switched on in the settings (ui/settings.js); what was said before that is in it all the same.
 * With the mouse free it can be scrolled.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const KEPT = 60; // lines
  const TWICE = 12; // somebody who says a line again is not written down again while it is among so many last ones
  const GAP = 8; // px to what stands over and under it
  const LEAST = 90; // px: with less room than this it is away

  class SpeechLog {
    /** `root` is the empty #speechlog element. */
    constructor(root, game) {
      this.root = root;
      this.game = game;
      this.on = false;
      this.lines = []; // { person, la, row }
      if (game.speech) game.speech.onSaid = (voice, line, person) => this._said(voice, line, person);
    }

    setOn(on) {
      this.on = on;
      this.sync();
    }

    _said(voice, line, person) {
      if (this.lines.slice(-TWICE).some((l) => l.person === person && l.la === line.la)) return;
      const { root } = this, atEnd = root.scrollHeight - root.scrollTop - root.clientHeight < 30, row = el('p');
      row.append(el('b', null, voice.title), el('span', null, line.en || line.la));
      if (line.en) row.append(el('i', null, line.la));
      this.lines.push({ person, la: line.la, row });
      root.append(row);
      if (this.lines.length > KEPT) this.lines.shift().row.remove();
      if (atEnd) root.scrollTop = root.scrollHeight; // else somebody is reading further up
    }

    /** Shows or hides it, and fits it between the legends and the coordinates; called a few times a second. */
    sync() {
      const { root } = this, was = root.hidden;
      let on = this.on && this.lines.length > 0 && !this.game.edits.active;
      if (on) {
        const box = (id) => { const e = document.getElementById(id); return e && !e.hidden && e.offsetHeight ? e.getBoundingClientRect() : null; };
        const over = box('legends') || box('hud') || box('place') || box('chip'), under = box('coords'), foot = parseFloat(document.body.style.getPropertyValue('--foot')) || 0;
        const top = (over ? over.bottom : 0) + GAP, bottom = under ? window.innerHeight - under.top + GAP : foot + GAP, room = window.innerHeight - top - bottom;
        on = room >= LEAST;
        root.style.bottom = bottom + 'px';
        root.style.maxHeight = Math.min(room, window.innerHeight * 0.4) + 'px';
      }
      root.hidden = !on;
      if (on && was) root.scrollTop = root.scrollHeight;
    }
  }

  Rome.SpeechLog = SpeechLog;
})(window.Rome);
