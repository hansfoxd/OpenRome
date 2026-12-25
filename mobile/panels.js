/**
 * What the phone page says in words: the word of welcome, the name of the building one looks at, the card about it, and the
 * options. The choices are kept in the browser (`phone.kept`); the mute is that of the game (audio/audio.js).
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone, STORE = 'rome-phone';
  const $ = (id) => document.getElementById(id);

  /** What was chosen in the options. The city stands at the hour it was packed at until somebody lets the time pass. */
  const kept = (phone.kept = { people: true, music: false, passing: false, hour: 11, weather: 'clear' });
  try { Object.assign(kept, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) { /* storage blocked */ }
  const keep = (what) => { Object.assign(kept, what); try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch (e) { /* storage blocked */ } };

  // It can be read while the city loads.
  $('enter').addEventListener('click', () => { $('welcome').hidden = true; });

  phone.Panels = class {
    constructor({ head, life, sky, walls }) {
      Object.assign(this, { head, life, sky, shown: 0, told: 0 });
      const show = (id, on) => { for (const k of ['card', 'options']) $(k).hidden = !(on && k === id); };
      for (const b of document.querySelectorAll('.panel .shut')) b.addEventListener('click', () => show());
      $('about').addEventListener('click', () => { if ($('card').hidden || this.told !== this.shown) { this._tell(this.shown); show('card', true); } else show(); });
      $('more').addEventListener('click', () => show('options', $('options').hidden));
      $('mapbutton').addEventListener('click', () => show());

      const flip = (id, get, set) => {
        const b = $(id), say = () => b.setAttribute('aria-checked', !!get());
        b.addEventListener('click', () => { set(!get()); say(); });
        say();
      };
      const { audio, music } = life;
      flip('people', () => life.on, (on) => { life.setPeople(on); keep({ people: on }); });
      flip('sound', () => !audio.muted, (on) => audio.setMuted(!on));
      flip('music', () => !music.hushed, (on) => { music.hushed = !on; keep({ music: on }); });
      flip('passing', () => sky.clock > 0, (on) => { sky.clock = on ? 1 : 0; keep({ passing: on, hour: sky.hour }); });
      const about = $('writing-note'), usual = about.textContent;
      $('more').addEventListener('click', () => { about.textContent = usual; });
      $('writing').addEventListener('click', () => { if (walls.write()) show(); else about.textContent = 'No wall is near enough. Go up to one, point the dot at it and try again'; });
      flip('speed', () => !$('stats').hidden, (on) => { $('stats').hidden = !on; });
      music.hushed = !kept.music;
      $('music').setAttribute('aria-checked', kept.music);
      if (!kept.people) { life.setPeople(false); $('people').setAttribute('aria-checked', false); }

      $('time').addEventListener('input', () => { sky.setHour(+$('time').value); this.tick(); });
      $('time').addEventListener('change', () => keep({ hour: sky.hour }));
      const mark = () => { for (const b of $('weather').children) b.setAttribute('aria-pressed', b.dataset.weather === sky.weather); };
      for (const [name, title] of [['clear', 'Clear'], ['hazy', 'Hazy'], ['overcast', 'Cloudy'], ['rain', 'Rain']]) {
        const b = document.createElement('button');
        b.textContent = title;
        b.dataset.weather = name;
        b.addEventListener('click', () => { sky.setWeather(name); keep({ weather: name }); mark(); });
        $('weather').append(b);
      }
      mark();

      // A browser lets sound begin only once the page was touched.
      const wake = () => { audio.unlock(); music.unlock(); };
      for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true });
    }

    /** The name of landmark `n` at the top, or none. */
    name(n) {
      if (n === this.shown) return;
      const el = $('name');
      if (n) {
        const row = this.head.names[n];
        el.querySelector('b').textContent = row[0];
        el.querySelector('span').textContent = phone.english(row);
        el.classList.toggle('more', !!row[2]);
      }
      this.shown = n;
      el.classList.toggle('on', !!n);
    }

    /** Writes the card about landmark `n`. */
    _tell(n) {
      const row = this.head.names[n], card = $('card');
      if (!row) return;
      this.told = n;
      card.querySelector('h2').textContent = row[0];
      card.querySelector('p').textContent = [phone.english(row), row[3] && 'Built ' + (row[3] < 0 ? -row[3] + ' BC' : 'AD ' + row[3])].filter(Boolean).join('. ');
      const text = card.querySelector('.text');
      text.textContent = row[2];
      card.scrollTop = 0;
      // Below it, its history with photographs of what is left, brought in when the first card is opened.
      Rome.placeHistory.load().then(() => {
        const page = this.told === n && !text.querySelector('.history') && Rome.placeHistory.page(row[4]);
        if (page) text.append(page);
      }, () => {});
    }

    /** Once a frame: the clock of the options. */
    tick() {
      if ($('options').hidden) return;
      const text = this.sky.timeString();
      if (this.clock === text) return;
      this.clock = text;
      $('hour').textContent = text;
      if (document.activeElement !== $('time') || this.sky.clock) $('time').value = this.sky.hour;
    }
  };
})(window.Rome);
