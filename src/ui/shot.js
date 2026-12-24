/**
 * Shot: X saves the view as a picture, with nothing of the game over it: no bars, names, icons, pins, travel marker or handles of
 * the builder (`unsigned` in render/context.js), and no speech, which is text of the page. It is as large and as fine as the view
 * is drawn. With max render on it waits until that has worked the picture out (render/still.js); X again takes it as it is.
 * The file goes to the browser's downloads.
 */
(function (Rome) {
  'use strict';

  const KEY = 'KeyX';
  const LONG = 5000; // ms that a line of more than a few words stays

  class Shot {
    /** `say(text, ms)` puts a line on the screen; `covered()`: something else than the city has it. */
    constructor(game, say, covered) {
      this.game = game;
      this.say = say;
      this.waiting = false; // for max render
      // Before everything else that listens: the games, tours and paintings keep the keys to themselves.
      window.addEventListener('keydown', (e) => {
        if (e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e) || covered()) return;
        this.take();
      }, true);
    }

    /** Max render is on and has not finished the picture. */
    get _early() {
      const r = this.game.render;
      return this.game.maxRender.on && !!r.post && r.still.done < 1;
    }

    take() {
      if (this._early && !this.waiting) {
        this.waiting = true;
        this.say('The screenshot is taken when max render is ready. Hold still, or press X again to take it now', LONG);
        return;
      }
      this._save();
    }

    /** After each frame. */
    tick() {
      if (this.waiting && !this._early) this._save();
    }

    _save() {
      this.waiting = false;
      const t = new Date(), two = (n) => String(n).padStart(2, '0');
      const name = 'rome-' + [t.getFullYear(), two(t.getMonth() + 1), two(t.getDate()), two(t.getHours()), two(t.getMinutes()), two(t.getSeconds())].join('-') + '.png';
      this.game.render.picture().then((blob) => {
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        this.say('Screenshot saved in your downloads: ' + name, LONG);
      }, (err) => this.say('No screenshot: ' + err.message, LONG));
    }
  }

  Rome.Shot = Shot;
})(window.Rome);
