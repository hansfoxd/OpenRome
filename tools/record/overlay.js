/**
 * Overlay: what a tour shows over the picture, drawn into the video: its words, the names over things, the meaning of the evidence colours, speech
 * bubbles, the logo and the dark between two places. Nothing else of the page is taken: no bar, no pointer, no key hints.
 *
 * Each piece is drawn once by the browser itself, with the styles of the page (as an SVG picture, at the size of the video), and then laid on
 * every frame where the page has it. Also here: the title at the start and the signature.
 */
(function (global) {
  'use strict';

  const ROOM = 40; // px round a piece for its shadow
  const DARK = 'text-shadow: 0 0 2px rgba(20, 14, 6, 0.95), 0 1px 3px rgba(20, 14, 6, 0.95), 0 0 6px rgba(20, 14, 6, 0.85), 0 0 14px rgba(20, 14, 6, 0.8)'; // that of the signature, which often stands on pale paving
  const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  class Overlay {
    /** `w` is the page of the game, `ctx` where the frame is drawn, `scale` the pixels of the video for one of the page. */
    constructor(w, ctx, scale) {
      this.w = w;
      this.ctx = ctx;
      this.scale = scale;
      this.made = new Map(); // what a piece says and looks like -> its picture
      this.css = Array.from(w.document.styleSheets, (s) => Array.from(s.cssRules, (r) => r.cssText).join('\n')).join('\n');
    }

    /** A picture of `html` (well formed) in a box of `width` x `height` px of the page, with the element it stands in. */
    async _draw(html, width, height, inside = ['<div id="tours"><div class="tour-player">', '</div></div>']) {
      const W = Math.ceil(width + 2 * ROOM), H = Math.ceil(height + 2 * ROOM);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><style>' + escape(this.css) + '</style>'
        + '<foreignObject width="100%" height="100%"><body xmlns="http://www.w3.org/1999/xhtml" class="touring tour-speech" style="background: none; width: ' + W + 'px; height: ' + H + 'px">'
        + inside[0] + html + inside[1] + '</body></foreignObject></svg>';
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      const c = document.createElement('canvas'), k = this.scale;
      c.width = Math.ceil(W * k);
      c.height = Math.ceil(H * k);
      c.getContext('2d').drawImage(img, 0, 0, W * k, H * k);
      return c;
    }

    /** The picture of an element of the page as it looks now, `key` saying what it depends on. */
    _piece(el, key, width, height, inside) {
      const id = key + '|' + width.toFixed(1);
      if (!this.made.has(id)) {
        const copy = el.cloneNode(true);
        copy.style.cssText += ';position:absolute;left:' + ROOM + 'px;top:' + ROOM + 'px;right:auto;bottom:auto;margin:0;transform:none;opacity:1;box-sizing:border-box;max-width:none;width:' + (width + 0.05) + 'px;height:' + height + 'px';
        copy.querySelectorAll('img').forEach((img) => img.setAttribute('src', this.pictures[img.getAttribute('src')]));
        this.made.set(id, this._draw(new XMLSerializer().serializeToString(copy), width, height, inside));
      }
      return this.made.get(id);
    }

    /** Gets ready what is there all the time. `title` at the start, `sign` in the corner at the bottom left. */
    async prepare(title, sign) {
      const { w } = this, read = async (src) => {
        const blob = await (await w.fetch(src)).blob();
        return new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob); });
      };
      this.pictures = {};
      for (const img of w.document.querySelectorAll('.tour-brand img')) this.pictures[img.getAttribute('src')] = await read(img.src);
      this.title = title && await this._draw('<div class="tour-words middle" style="left:0;top:0;transform:none;box-sizing:border-box;width:1100px;height:300px;margin:' + ROOM + 'px;padding:0;display:flex;align-items:center;justify-content:center"><h2 style="margin:0;font-size:46px">' + escape(title) + '</h2></div>', 1100, 300);
      this.sign = sign && await this._draw('<div style="position:absolute;left:' + ROOM + 'px;top:' + ROOM + "px;white-space:nowrap;font:15px/20px Georgia, 'Times New Roman', serif;letter-spacing:0.04em;color:#fff6e0;" + DARK + '">' + escape(sign) + '</div>', 420, 20);
    }

    /**
     * What stands on the page at this moment, from the back to the front. Taken together with the picture of the city; drawing it may wait.
     * `bare`: without the words of the tour, while the title stands there.
     */
    look(player, bare) {
      const list = [], doc = this.w.document, show = player.show;
      const add = (el, key, more) => {
        const alpha = Math.min(1, el.style.opacity === '' ? 1 : parseFloat(el.style.opacity));
        const r = el.getBoundingClientRect();
        if (el.hidden || !(alpha > 0) || !r.width) return;
        const size = more && more.size ? more.size : [r.width, r.height];
        list.push(Object.assign({ x: r.left, y: r.top, w: r.width, h: r.height, k: r.width / size[0], alpha, blur: this.w.getComputedStyle(el).backdropFilter !== 'none', picture: this._piece(el, key, size[0], size[1], more && more.inside) }, more));
      };
      if (doc.body.classList.contains('tour-speech')) for (const el of doc.querySelectorAll('#speech > div:not([hidden])')) {
        add(el, el.className + el.style.getPropertyValue('--point') + el.innerHTML, { size: [el.offsetWidth, el.offsetHeight], inside: ['<div id="speech" style="position:absolute">', '</div>'] });
      }
      list.push({ dark: parseFloat(show.dark.style.opacity) || 0 });
      if (!bare) {
        for (const el of show.names.children) {
          if (el.hidden) continue;
          const b = el.firstElementChild, line = b.nextElementSibling, r = el.getBoundingClientRect(), alpha = parseFloat(el.style.opacity);
          list.push({ line: [r.left + parseFloat(line.style.left) - 1, r.top + 28, parseFloat(line.style.height)], alpha });
          add(b, 'name' + b.textContent, { alpha, inside: ['<div id="tours"><div class="tour-player"><div class="tour-names"><div class="tour-name">', '</div></div></div></div>'] });
        }
        if (!show.words.hidden) add(show.words, show.words.className + show.words.innerHTML);
      }
      if (!show.grades.hidden) add(show.grades, 'grades');
      add(player.el.querySelector('.tour-brand'), 'brand');
      return list;
    }

    /** Lays the pieces of `look` on the frame. `title`: how strong the title is, 0 to 1; `fade`: how dark the whole picture is. */
    async lay(list, title, fade) {
      const { ctx, scale: k } = this, { width: W, height: H } = ctx.canvas;
      for (const q of list) {
        if (q.dark !== undefined) {
          if (q.dark > 0) { ctx.globalAlpha = Math.min(1, q.dark); ctx.fillStyle = '#0c0906'; ctx.fillRect(0, 0, W, H); }
        } else if (q.line) {
          const [x, y, h] = q.line, g = ctx.createLinearGradient(0, y * k, 0, (y + h) * k);
          g.addColorStop(0, '#f1d9a8');
          g.addColorStop(1, 'rgba(241, 217, 168, 0.25)');
          ctx.globalAlpha = q.alpha;
          ctx.fillStyle = g;
          ctx.fillRect(x * k, y * k, 2 * k, h * k);
        } else {
          const picture = await q.picture;
          ctx.globalAlpha = q.alpha;
          if (q.blur) { // the page blurs what is behind such a box
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(q.x * k, q.y * k, q.w * k, q.h * k, 10 * k);
            ctx.clip();
            ctx.filter = 'blur(' + 5 * k + 'px)';
            const m = 20 * k, x = Math.max(0, q.x * k - m), y = Math.max(0, q.y * k - m), w = Math.min(W - x, q.w * k + 2 * m), h = Math.min(H - y, q.h * k + 2 * m);
            ctx.drawImage(ctx.canvas, x, y, w, h, x, y, w, h);
            ctx.restore();
          }
          // What stands still goes on whole pixels: it is sharper, and an edge that ends within one leaves a thin line. What moves would shake.
          const x = (q.x - ROOM * q.k) * k, y = (q.y - ROOM * q.k) * k, still = q.k === 1 && !q.inside;
          ctx.drawImage(picture, still ? Math.round(x) : x, still ? Math.round(y) : y, picture.width * q.k, picture.height * q.k);
        }
      }
      if (title > 0 && this.title) { ctx.globalAlpha = title; ctx.drawImage(this.title, (W - this.title.width) / 2, (H - this.title.height) / 2); }
      if (this.sign) { ctx.globalAlpha = 1; ctx.drawImage(this.sign, (22 - ROOM) * k, H - (18 + 20 + ROOM) * k); }
      if (fade > 0) { ctx.globalAlpha = Math.min(1, fade); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
      ctx.globalAlpha = 1;
    }
  }

  global.Overlay = Overlay;
})(window);
