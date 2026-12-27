/**
 * BarCord: the red cord along the top edge of the bar at the foot of the view (ui/keybar.js), drawn once on a canvas as wide as the window. The
 * wool is a picture (bar-cord.webp, made by tools/bar/build.py), laid along a line that hangs a little.
 */
(function (Rome) {
  'use strict';

  const SCALE = 0.225; // px on the screen for one of the picture
  const HIGH = 26; // px of the canvas
  const Y = 11;
  const SAG = 2.6; // px that it hangs through in the middle
  const PIECE = 2; // px of cord laid at a time
  // in the picture: [x, y, width, height] and the point that lies on the line
  const CORD = { at: [0, 2, 399, 31], y: 15.6 };

  class BarCord {
    constructor(root) {
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'bar-cord';
      root.prepend(this.canvas);
      this.picture = new Image();
      this.picture.onload = () => this.draw();
      this.picture.src = 'src/ui/bar-cord.webp';
      new ResizeObserver(() => this.draw()).observe(root);
    }

    draw() {
      const { canvas, picture } = this, width = canvas.parentNode.clientWidth;
      if (!width || !picture.naturalWidth) return;
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HIGH * dpr);
      const c = canvas.getContext('2d');
      c.scale(canvas.width / width, dpr);
      c.imageSmoothingQuality = 'high';
      const yOf = (x) => { const u = (x + 60) / (width + 120); return Y + SAG * 4 * u * (1 - u); };
      const [sx, sy, sw, sh] = CORD.at;
      let along = 0; // px of the picture that are laid
      for (let x = -4; x < width + 4;) {
        const y = yOf(x), turn = Math.atan2(yOf(x + PIECE) - y, PIECE), from = along % sw, take = Math.min(PIECE / SCALE, sw - from);
        c.save();
        c.translate(x, y);
        c.rotate(turn);
        c.drawImage(picture, sx + from, sy, Math.min(take + 2, sw - from), sh, 0, -CORD.y * SCALE, Math.min(take + 2, sw - from) * SCALE, sh * SCALE); // a little over the next, against seams
        c.restore();
        along += take;
        x += take * SCALE * Math.cos(turn);
      }
    }
  }

  Rome.BarCord = BarCord;
})(window.Rome);
