/**
 * SkyPanel: the hour of the day, how fast it passes, the weather and the pause, in a small panel over the key bar (T, ui/keybar.js).
 * How it opens and closes is ui/barpanel.js. While it is open the arrows move the hour, 0 and P do what they
 * always do, and T or Esc closes it. The settings have the same controls (ui/settings.js). Under the weather are the
 * processions (world/processions.js): each button sends one through the street the walker is in.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;

  // [word, hour, line drawing on a 24 by 24 grid]
  const TIMES = [
    ['Dawn', 4.75, 'M3 19h18M7 19a5 5 0 0 1 10 0M12 3.5v7M9 6.5l3-3 3 3'],
    ['Midday', 12, 'M12 5.5a4 4 0 1 0 .1 0M12 1.5v1.3M5 9.5H3.7M20.3 9.5H19M7 4.5l.9.9M17 4.5l-.9.9M3 19h18'],
    ['Sunset', 19.25, 'M3 19h18M7 19a5 5 0 0 1 10 0M12 3.5v7M9 7.5l3 3 3-3'],
    ['Night', 22.5, 'M19.5 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9.5 10z'],
  ];
  // How fast the day passes: [clock, what it does, drawing].
  const SPEEDS = [[0, 'Stop the time of day; people, clouds and water go on', 'M6.5 6.5h11v11h-11z'], [1, 'The day passes at its normal pace', 'M7.5 5l11 7-11 7z'], [2, 'The day passes fast', 'M4 6l8 6-8 6zM12.5 6l8 6-8 6z']];
  const NEAR = 0.2; // hours: a time of the row is lit this close to its hour
  // Line drawings on a 24 by 24 grid, one for each of Rome.weatherNames.
  const WEATHER = {
    clear: ['Clear', 'M12 7.5a4.5 4.5 0 1 0 .1 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5'],
    hazy: ['Hazy', 'M7.5 12a4.5 4.5 0 0 1 9 0M12 3v2M4 12H2.5M21.5 12H20M6.3 6.3l1.3 1.3M17.7 6.3l-1.3 1.3M4 15.5h16M6.5 19h11'],
    overcast: ['Overcast', 'M7 18.5a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 10a4.3 4.3 0 0 1 0 8.5z'],
    rain: ['Rain', 'M7 15a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 6.5 4.3 4.3 0 0 1 17 15zM8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3'],
    fog: ['Fog', 'M3 7h18M3 11h18M3 15h18M3 19h18'],
  };
  // The processions of the city: [kind, word, drawing].
  const PROCESSIONS = [
    ['funeral', 'Funeral', 'M4 15h16M6 15v3M18 15v3M7 15v-3.5h10V15M12 4v4M10 6h4'],
    ['sacrifice', 'Sacrifice', 'M6 5c0 4 3 5 6 5s6-1 6-5M8.5 10l1.5 9h4l1.5-9M10.7 13v.1M13.3 13v.1'],
    ['wedding', 'Wedding', 'M12 10c-3-2-2-5 0-7 2 2 3 5 0 7zM10 11h4l-1 10h-2z'],
    ['litter', 'Litter', 'M2 14h20M6 14v4h12v-4M6 14V7M18 14V7M4.5 7h15l-2-3h-11z'],
  ];

  const drawing = (path) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';

  /** A button with a drawing over a word. */
  function pictured(path, word, onClick) {
    const b = Rome.ui.button('', onClick), icon = el('i');
    icon.innerHTML = drawing(path);
    b.append(icon, el('span', null, word));
    return b;
  }

  /**
   * The hour as a slider, the row of times and the row of the weather, which the photo mode has too (ui/photo.js): { hour, times, weather }, the
   * elements, and sync(). `after()` is called when one of them was used. `step`: hours of the slider; `now`: the weather changes without a blend.
   */
  Rome.skyControls = function (sky, after, { step = 0.25, now = false } = {}) {
    const set = (change) => () => { change(); after(); };
    const slider = Rome.ui.slider(0, 24, step, () => '', (h) => { sky.setHour(Math.min(h, 23.99)); after(); });
    slider.el.classList.add('sky-hour');
    const times = el('div', 'sky-times');
    const hours = TIMES.map(([name, h, path]) => {
      const b = pictured(path, name, set(() => sky.setHour(h)));
      times.append(b);
      return [b, h];
    });
    const weather = el('div', 'sky-weather');
    const kinds = Rome.weatherNames.map((name) => {
      const [title, path] = WEATHER[name], b = pictured(path, title, set(() => sky.setWeather(name, now)));
      weather.append(b);
      return [b, name];
    });
    return {
      hour: slider.el, times, weather,
      sync() {
        slider.set(sky.hour);
        for (const [b, h] of hours) b.classList.toggle('on', Math.abs(sky.hour - h) < NEAR);
        for (const [b, name] of kinds) b.classList.toggle('on', sky.weather === name);
      },
    };
  };

  class SkyPanel extends Rome.BarPanel {
    /** `setClock(c)` sets how fast the day passes and remembers it. */
    constructor(root, game, setClock, slot) {
      super(root, game, slot);
      this.setClock = setClock;
    }

    _build() {
      const sky = this.game.sky, ui = Rome.ui;
      const head = el('header');
      this.now = el('b');
      this.phase = el('span');
      const close = ui.button('\u00d7', () => this.close(), 'ui-close');
      close.title = Rome.keys.fill('Close ({time})');
      head.append(this.now, this.phase, close);

      this.sky = Rome.skyControls(sky, () => this.sync());

      this.speed = ui.choice(SPEEDS.map(([c]) => [c, '']), (c) => { this.setClock(c); this.sync(); });
      SPEEDS.forEach(([, what, path], i) => {
        const b = this.speed.el.children[i];
        b.innerHTML = drawing(path);
        b.title = what;
        b.setAttribute('aria-label', what);
      });
      const speed = ui.row('Speed', this.speed.el);
      speed.firstChild.append(el('kbd', null, Rome.keys.label('clock')));
      this.pause = ui.toggle((on) => { if (Rome.clock.paused !== on) Rome.clock.toggle(); this.sync(); });
      const pause = ui.row('Pause everything', this.pause.el);
      pause.firstChild.append(el('kbd', null, Rome.keys.label('pause')));
      pause.title = 'Stops the day, people, clouds, rain and water';
      const past = el('div', 'sky-times sky-past'), news = el('p', 'ui-note');
      news.textContent = 'Processions pass now and then. These send one through your street.';
      for (const [kind, name, path] of PROCESSIONS) past.append(pictured(path, name, () => { news.textContent = Rome.processions.call(kind) || 'Nobody is in the streets now.'; }));
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['\u2190 \u2192', 'an hour'], [Rome.keys.label('time'), 'close']]) foot.append(el('kbd', null, key), ' ' + what + ' ');
      this.root.append(head, this.sky.hour, this.sky.times, this.sky.weather, speed, pause, past, news, foot);
    }

    _key(e) {
      const sky = this.game.sky, code = e.code;
      if (code === 'ArrowLeft' || code === 'ArrowRight') sky.addHours(code === 'ArrowLeft' ? -1 : 1);
      else if (code === 'Digit0' || code === 'Numpad0') { if (!e.repeat) this.setClock((sky.clock + 1) % 3); }
      else if (Rome.keys.is(e, 'time', 'menu')) { if (!e.repeat) this.close(); }
      else return false;
      return true;
    }

    /** Follows the sky; called a few times a second while it is open. */
    sync() {
      const sky = this.game.sky;
      this.now.textContent = sky.timeString();
      this.phase.textContent = sky.phaseName() + ' \u00b7 ' + sky.weatherTitle();
      this.sky.sync();
      this.speed.set(sky.clock);
      this.pause.set(Rome.clock.paused);
    }
  }

  Rome.SkyPanel = SkyPanel;
})(window.Rome);
