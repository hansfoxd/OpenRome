/**
 * ExploreHud: what is on screen while exploring, and nothing else. A compass tape at the top, the time and weather
 * beside it with the name of the area one is in under it (plan/whereabouts.js), a gear that opens the settings (ui/settings.js), an optional frame rate, and elsewhere the description
 * card of what the crosshair is on (main.js) and the bar with the keys (ui/keybar.js). The developer's coordinates and tools are the builder's (ui/builder.js).
 */
(function (Rome) {
  'use strict';

  const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const STEP = 56; // px between two points of the compass tape (45 degrees)
  const WIDTH = 280; // px of tape that is seen
  const MARK = 122; // px from the middle of the tape at which the travel marker stops
  const STAY = 700; // ms one has to be in a new area before its name is shown, so that it does not flicker along a border

  class ExploreHud {
    /** `root` holds #compass-tape, #compass-read, #compass-mark, #mark-read, #chip-time, #chip-sub, #place, #paused and #fps. */
    constructor(root, game) {
      this.game = game;
      this.root = root;
      this.tape = root.querySelector('#compass-tape');
      this.read = root.querySelector('#compass-read');
      this.mark = root.querySelector('#compass-mark');
      this.markRead = root.querySelector('#mark-read');
      Object.assign(this.mark.firstChild.style, { backgroundColor: Rome.icons.colour('travel'), backgroundImage: 'url(' + Rome.icons.glyphUrl('travel') + ')' });
      this.time = root.querySelector('#chip-time');
      this.sub = root.querySelector('#chip-sub');
      this.fps = root.querySelector('#fps');
      this.place = root.querySelector('#place');
      this.placeName = root.querySelector('#place-name');
      this.placeAbout = root.querySelector('#place-about');
      this.placeOn = true;
      this._place = this._next = ''; // the area on the screen, and the one that is about to be
      this._since = 0;
      this.showFps = false;
      this.paused = root.querySelector('#paused');
      this.maxRender = root.querySelector('#max-render');
      this.slow = document.createElement('div');
      this.slow.id = 'slow';
      this.slow.hidden = true;
      this.slow.innerHTML = Rome.KeyBar.drawing('slow') + '<span></span><kbd>Z</kbd>';
      this.paused.after(this.slow);
      this._slow = ''; // what it says
      this.coords = document.getElementById('coords');
      this.coordsOn = true;
      // Three turns of the compass side by side, so the tape never runs out when it wraps past north.
      for (let turn = 0; turn < 3; turn++) {
        for (const p of POINTS) {
          const s = document.createElement('span');
          s.textContent = p;
          if (p.length === 1) s.className = 'cardinal';
          this.tape.append(s);
        }
      }
    }

    /** The name of the area under the clock. */
    setPlace(on) {
      this.placeOn = on;
    }

    setCoords(on) {
      this.coordsOn = on;
      this.coords.hidden = !on;
    }

    setFps(on) {
      this.showFps = on;
      this.fps.hidden = !on;
    }

    /** Names the area at (x, z). In the builder it is away: the card of what is picked lies there. */
    _whereabouts(x, z) {
      const on = this.placeOn && !this.game.edits.active;
      if (this.place.hidden === on) {
        this.place.hidden = !on;
        this.root.parentNode.classList.toggle('with-place', on); // what else is in that corner moves down (game.css)
      }
      if (!on) return;
      const at = Rome.whereabouts.at(this.game.plan, x, z), key = at.name + '|' + at.about, now = performance.now();
      if (key !== this._next) { this._next = key; this._since = now; }
      if (key === this._place || (this._place && now - this._since < STAY)) return;
      const other = this.placeName.textContent !== at.name;
      this._place = key;
      this.placeName.textContent = at.name;
      this.placeAbout.textContent = at.about;
      if (other && this.place.animate) this.place.animate([{ borderColor: 'var(--accent)', opacity: 0.3 }, { borderColor: 'var(--accent)', opacity: 1, offset: 0.2 }, {}], 1800);
    }

    /** The travel marker (ui/travelmark.js) at the compass: which way it lies, how far off and what it is. Out of view it waits at the end of the tape that is the shorter turn. */
    _marked(x, z, yaw) {
      const place = this.game.edits.active ? null : this.game.travelMark.place;
      this.mark.hidden = this.markRead.hidden = !place;
      if (!place) return;
      const dx = place.at[0] - x, dz = place.at[1] - z, far = Math.hypot(dx, dz), turn = Math.atan2(dx, -dz) - yaw;
      const off = (Math.atan2(Math.sin(turn), Math.cos(turn)) / (Math.PI / 4)) * STEP;
      this.mark.style.transform = 'translateX(' + Math.max(-MARK, Math.min(MARK, off)).toFixed(1) + 'px)';
      this.mark.classList.toggle('left', off < -MARK);
      this.mark.classList.toggle('right', off > MARK);
      const text = place.name + ' · ' + (far < 995 ? (far < 100 ? Math.round(far) : Math.round(far / 10) * 10) + ' m' : (far / 1000).toFixed(1) + ' km');
      if (this.markRead.textContent !== text) this.markRead.textContent = text;
    }

    /** Slow walking or slow flying (Z), said for as long as it is on; called every frame, so that it answers the key at once. The builder has a word of its own for it (main.js). */
    slowed() {
      const player = this.game.world.get(this.game.player, 'PlayerControlled');
      const word = this.game.edits.active || !(player.flying ? player.slowFlight : player.slowWalk) ? '' : player.flying ? 'Slow flying' : 'Slow walking';
      if (word === this._slow) return;
      this._slow = word;
      this.slow.hidden = !word;
      this.slow.querySelector('span').textContent = word;
    }

    /** `at` is where the view is: { x, z, yaw }, yaw in radians, 0 facing north and growing towards east. */
    update({ x, z, yaw }) {
      this._whereabouts(x, z);
      this._marked(x, z, yaw);
      const h = (((yaw * 180) / Math.PI) % 360 + 360) % 360;
      const centre = (POINTS.length + h / 45) * STEP + STEP / 2;
      this.tape.style.transform = 'translateX(' + (WIDTH / 2 - centre).toFixed(1) + 'px)';
      this.read.textContent = Math.round(h) % 360 + '°';
      const sky = this.game.sky;
      this.paused.hidden = !Rome.clock.paused;
      const max = this.game.maxRender.words;
      this.maxRender.hidden = !max;
      if (max) this.maxRender.textContent = max;
      this.time.textContent = sky.timeString();
      this.sub.textContent = sky.weatherTitle() + ' · ' + sky.phaseName();
      if (this.showFps) this.fps.textContent = this.game.fps.toFixed(0) + ' fps';
    }
  }

  Rome.ExploreHud = ExploreHud;
})(window.Rome);
