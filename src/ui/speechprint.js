/**
 * Rome.speechPrint: draws what people say on a saved picture, for the photo mode (ui/photo.js). On the screen the strips over the heads
 * are elements of the page (ecs/systems/speech.js), which no picture of the view has in it. Here each is drawn once more where it stands
 * and as it is broken into lines, with its fonts and colours from game.css, but as fine as the picture is.
 */
(function (Rome) {
  'use strict';

  const ROUND = 9, TIP = 5; // px: the corners of a strip and its point, as in game.css

  /** The lines of the text in `el` as the page broke them: [{ text, left, top }]. */
  function linesOf(el) {
    const range = document.createRange(), node = el.firstChild, out = [];
    for (let i = 0; i < node.data.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const c = node.data[i], r = range.getClientRects()[0], line = out[out.length - 1];
      if (/\s/.test(c) && !(r && r.width)) continue; // where a line ends
      if (r && r.width && (!line || r.top > line.top + r.height / 2)) out.push({ text: c, left: r.left, top: r.top });
      else if (line) line.text += c;
    }
    return out;
  }

  /** The runes, which are small drawings (`runes` in world/speech.js). */
  function runes(ctx, el) {
    for (const svg of el.querySelectorAll('svg')) {
      const r = svg.getBoundingClientRect(), box = svg.viewBox.baseVal, size = r.height / box.height;
      ctx.save();
      ctx.translate(r.left - box.x * size, r.top - box.y * size);
      ctx.scale(size, size);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = parseFloat(getComputedStyle(svg).strokeWidth);
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const path of svg.children) {
        const x = path.transform.baseVal[0].matrix.e;
        ctx.translate(x, 0);
        ctx.stroke(new Path2D(path.getAttribute('d')));
        ctx.translate(-x, 0);
      }
      ctx.restore();
    }
  }

  function strip(ctx, el) {
    const css = getComputedStyle(el), at = el.getBoundingClientRect(), size = new DOMMatrix(css.transform).a, strength = +css.opacity;
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.fillStyle = css.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(at.left, at.top, at.width, at.height, ROUND * size);
    if (!el.classList.contains('moved')) {
      const x = at.left + parseFloat(el.style.getPropertyValue('--point')) * size;
      ctx.moveTo(x - TIP * size, at.bottom);
      ctx.lineTo(x + TIP * size, at.bottom);
      ctx.lineTo(x, at.bottom + TIP * size);
    }
    ctx.fill();
    const fine = ctx.getTransform().a * size; // a shadow is in pixels of the picture
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowOffsetY = fine;
    ctx.shadowBlur = 2 * fine;
    for (const part of el.children) {
      if (!part.firstChild) continue;
      const own = getComputedStyle(part);
      ctx.globalAlpha = strength * own.opacity;
      ctx.fillStyle = own.color;
      if (part.querySelector('svg')) { runes(ctx, part); continue; }
      ctx.font = own.fontWeight + ' ' + parseFloat(own.fontSize) * size + 'px ' + own.fontFamily;
      ctx.letterSpacing = (parseFloat(own.letterSpacing) || 0) * size + 'px';
      const rise = ctx.measureText('A').fontBoundingBoxAscent;
      for (const line of linesOf(part)) ctx.fillText(line.text, line.left, line.top + rise);
    }
    ctx.restore();
  }

  /** `ctx` draws in pixels of the page (`picture` in render/context.js). */
  Rome.speechPrint = function (ctx) {
    for (const el of document.querySelectorAll('#speech > div:not([hidden])')) strip(ctx, el);
  };
})(window.Rome);
