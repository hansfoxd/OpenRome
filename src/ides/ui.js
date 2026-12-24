/** What is written over the Ides of March: what one sees, the keys, and the painting itself to lay over the scene. While it is up the city's own signs are away (`at-ides` on body). */
(function (Rome) {
  'use strict';
  const C = (Rome.ides = Rome.ides || {});
  const HIDDEN = ['explore', 'crosshair', 'target', 'coords', 'hint', 'pins', 'markers', 'speech', 'copied', 'door-prompt', 'empty', 'legends', 'hud', 'pending'];
  const PICTURE = 'data/paintings/camuccini-death-of-caesar.jpg';
  const WORDS_FOR = 14; // s that the text stays before it folds to its title

  const style = document.createElement('style');
  style.textContent = `${HIDDEN.map((id) => 'body.at-ides #' + id).join(', ')} { display: none !important; }
    #ides { position: fixed; inset: 0; z-index: 38; pointer-events: none; font: 15px/1.45 Georgia, serif; color: #f4ecd8; }
    #ides img { position: absolute; opacity: 0; transition: opacity .5s; }
    #ides img.on { opacity: 1; }
    #ides .words { position: absolute; left: 18px; top: 16px; max-width: 400px; padding: 10px 16px; border-radius: 6px; background: rgba(30, 22, 14, .78); }
    #ides .words b { display: block; font-size: 18px; font-weight: normal; color: #f1d98a; }
    #ides .words p { margin: 6px 0 0; }
    #ides .words.short p { display: none; }
    #ides .keys { position: absolute; left: 18px; bottom: 14px; text-shadow: 0 1px 3px #000, 0 0 2px #000; }
    #ides kbd { border: 1px solid rgba(241, 217, 138, .8); border-radius: 3px; padding: 0 6px; margin-left: 10px; font-family: inherit; color: #f1d98a; }
    #ides kbd:first-child { margin-left: 0; }`;

  class Ui {
    constructor() {
      if (!style.isConnected) document.head.append(style);
      this.root = document.createElement('div');
      this.root.id = 'ides';
      this.root.innerHTML = `<img alt="">
        <div class="words"><b>15 March 44 BC: the killing of Julius Caesar</b>
          <p>The senators met in this hall that day. Caesar was stabbed 23 times and fell at the foot of Pompey\u2019s statue.</p>
          <p>The scene follows <i>The Death of Julius Caesar</i> by Vincenzo Camuccini, 1804 to 1805. The hall is his too: nobody knows what it looked like inside.</p></div>
        <div class="keys"></div>`;
      this.picture = this.root.querySelector('img');
      this.picture.src = PICTURE;
      this.words = this.root.querySelector('.words');
      this.keys = this.root.querySelector('.keys');
      this.left = WORDS_FOR;
      document.body.append(this.root);
      document.body.classList.add('at-ides');
    }

    /** The keys that work now; `there`: one stands where the painter stood. */
    help(there, locked, painted) {
      const text = `${locked ? '' : '<kbd>Click</kbd> to look round'}<kbd>W A S D</kbd> walk<kbd>V</kbd> the painter\u2019s place<kbd>C</kbd> ${painted && there ? 'back to the scene' : 'lay the painting over it'}<kbd>I</kbd> the text`;
      if (this._help !== text) this.keys.innerHTML = this._help = text;
    }

    /** Puts the painting at `box` = { x, y, w, h } of the window. */
    lay(box, on) {
      this.picture.classList.toggle('on', on);
      if (box) Object.assign(this.picture.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' });
    }

    tick(dt) { if (this.left > 0 && (this.left -= dt) <= 0) this.words.classList.add('short'); }
    toggle() { this.left = 0; this.words.classList.toggle('short'); }

    destroy() {
      this.root.remove();
      document.body.classList.remove('at-ides');
    }
  }

  C.Ui = Ui;
})(window.Rome);
