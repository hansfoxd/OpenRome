/**
 * What the phone page says in words: the word of welcome, the name of the building one looks at, the card about it, and the
 * options. The choices are kept in the browser (`phone.kept`); the sound is switched as on the start screen of the game (audio/switches.js).
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone, STORE = 'rome-phone';
  const $ = (id) => document.getElementById(id);
  const KIND = /^kind-/; // the records of data/history.js about a sort of building

  /** What was chosen in the options, and `thumbs`: they have moved and looked at the same time once (city.js); so has whoever chose something here before. The city stands at the hour it was packed at until somebody lets the time pass. */
  const kept = (phone.kept = { thumbs: false, people: true, full: true, music: false, passing: false, hour: 11, weather: 'clear' });
  try { const old = localStorage.getItem(STORE); if (old) Object.assign(kept, { thumbs: true }, JSON.parse(old)); } catch (e) { /* storage blocked */ }
  const keep = (phone.keep = (what) => { Object.assign(kept, what); try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch (e) { /* storage blocked */ } });

  // The music and the other sound, each by itself, in the word of welcome and in the options. Before the city is there it is only kept, and the city begins
  // with it. With both off the mute is on too, so that the sound costs nothing.
  let switches = new Rome.SoundSwitches();
  const heard = (which) => switches.on(which) && (which === 'sound' || kept.music);
  function hear(which, on) {
    if (which === 'music') { keep({ music: on }); switches.of.music.hushed = !on; }
    if (on || which === 'sound') switches.set(which, on);
    if (!heard('music') && !heard('sound')) switches.audio.setMuted(true);
    tellHeard();
  }
  function tellHeard() {
    for (const which of ['music', 'sound']) {
      const on = heard(which), b = document.querySelector('[data-heard="' + which + '"]');
      for (const e of [b, $(which)]) e.setAttribute('aria-checked', on);
      b.querySelector('span').textContent = (which === 'music' ? 'Music' : 'Sound') + (on ? '' : ' off');
    }
  }
  for (const which of ['music', 'sound']) for (const b of [$(which), document.querySelector('[data-heard="' + which + '"]')]) b.addEventListener('click', () => hear(which, !heard(which)));
  tellHeard();

  // It can be read while the city loads.
  $('enter').addEventListener('click', () => { $('welcome').hidden = true; });
  for (const g of Object.values(Rome.schema.GRADES)) $('marks').append(Object.assign(document.createElement('i'), { textContent: g.label, style: 'background: ' + g.color }));
  // A browser that cannot turn the screen by itself, as on an iPhone: whoever holds it upright is asked to do it.
  $('turn').hidden = !!(document.fullscreenEnabled && screen.orientation && screen.orientation.lock);

  // The page fills the screen, on its side, from the first tap on, as a browser allows it only then. Whoever drops out of it, by the back gesture or
  // on the way to another page, is back in it at the next touch; whoever leaves it by its button stays out, the next time too.
  if (document.fullscreenEnabled && window.ROME_TILES) {
    const full = $('full'), inside = () => !!document.fullscreenElement;
    // With it the screen turns on its side, however the device is held; a browser that cannot do that leaves it as it is. It turns back by itself.
    const fill = () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); });
    full.hidden = false;
    full.addEventListener('click', () => {
      keep({ full: !inside() });
      (inside() ? document.exitFullscreen() : fill()).catch(() => { full.hidden = true; });
    });
    document.addEventListener('fullscreenchange', () => full.setAttribute('aria-label', inside() ? 'Leave full screen' : 'Full screen'));
    $('enter').addEventListener('click', () => { if (kept.full && !inside()) fill().catch(() => {}); });
    addEventListener('pointerup', (e) => {
      if (!kept.full || inside() || !$('welcome').hidden || e.target.closest('#full, a, input, textarea')) return;
      fill().catch(() => {}); // not every touch is enough for a browser: then the next one
    });
  }

  phone.Panels = class {
    constructor({ head, life, sky, walls, sure }) {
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
      flip('passing', () => sky.clock > 0, (on) => { sky.clock = on ? 1 : 0; keep({ passing: on, hour: sky.hour }); });
      flip('sure', () => sure.value, (on) => { sure.value = on ? 1 : 0; $('grades').hidden = !on; });
      this._legend();
      const about = $('writing-note'), usual = about.textContent;
      $('more').addEventListener('click', () => { about.textContent = usual; });
      $('writing').addEventListener('click', () => { if (walls.write()) show(); else about.textContent = 'No wall is near enough. Go up to one, point the dot at it and try again'; });
      flip('speed', () => !$('stats').hidden, (on) => { $('stats').hidden = !on; });
      switches = new Rome.SoundSwitches(audio, music);
      music.hushed = !kept.music;
      tellHeard();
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
      const wake = () => audio.unlock();
      for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true });
    }

    /** What the colours of the grades mean; a tap says more of each. */
    _legend() {
      const box = $('grades'), list = box.querySelector('div');
      for (const g of Object.values(Rome.schema.GRADES)) list.append(this._grade(g));
      box.addEventListener('click', () => box.setAttribute('aria-expanded', box.classList.toggle('more')));
    }

    _grade(g) {
      const row = document.createElement('p'), chip = document.createElement('i'), text = document.createElement('span'), name = document.createElement('b'), about = document.createElement('span');
      chip.textContent = g.label;
      chip.style.background = g.color;
      name.textContent = g.name;
      about.textContent = g.about;
      text.append(name, about);
      row.append(chip, text);
      return row;
    }

    /** The name of building `n` at the top, or none. */
    name(n) {
      if (n === this.shown) return;
      const el = $('name');
      if (n) {
        const row = this.head.names[n];
        el.querySelector('b').textContent = row[0];
        el.querySelector('span').textContent = phone.english(row);
        el.classList.toggle('more', !!row[2] || KIND.test(row[4]));
      }
      this.shown = n;
      el.classList.toggle('on', !!n);
    }

    /** Writes the card about building `n`. */
    _tell(n) {
      const row = this.head.names[n], card = $('card');
      if (!row) return;
      this.told = n;
      card.querySelector('h2').textContent = row[0];
      card.querySelector('p').textContent = [phone.english(row), row[3] && 'Built ' + (row[3] < 0 ? -row[3] + ' BC' : 'AD ' + row[3])].filter(Boolean).join('. ');
      const text = card.querySelector('.text');
      text.textContent = row[2];
      const grade = card.querySelector('.grade'), g = Rome.schema.GRADES[row[5]];
      grade.replaceChildren(...(g ? [this._grade(g)] : []));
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
