/**
 * Sky: the clock and the weather. It works out where the sun and moon are for the hour of the day, which colours
 * the air, the sky and the light have then, how the weather bends them, and writes the result once a frame into
 * the shared uniforms of render/atmosphere.js, the sun and sky lights of the RenderContext, and the exposure of
 * the post chain. Nothing is drawn here: the sky dome, the haze, the cloud shadows on the ground, the glow of
 * windows and the rain all read the uniforms.
 *
 *   Time    `hour` (0 to 24, solar time: noon is when the sun is due south) and `day` (counted from the start, it
 *           moves the moon through its phases). The sun follows its true early-summer path at Rome's latitude, so the day
 *           is about fifteen hours long and the sun climbs to about 71 degrees at noon. The moon is placed from
 *           its phase. `clock` is 0 (stopped), 1 (a game hour a minute) or 2 (a game hour in ten seconds).
 *   Light   By day the sun casts the shadows; when it has gone the moon does, in the same light and shadow map. They
 *           swap while both are weak.
 *   Colour  The palette has a set for day, low sun (Dusk), twilight and night; the sun's height blends them.
 *   Weather clear, hazy, overcast, rain: a few numbers each (WEATHER), blended over a few seconds. In a full shower there is
 *           lightning now and then, with thunder some seconds after it (`thunder`, asked by ecs/systems/audio.js), and when the
 *           sun is back on wet air and lower than 42 degrees, a rainbow for a minute or two.
 *
 * For the people of the city: `Rome.sky.hour`, `.daylight` (0 night, 1 day), `.night`, `.isNight()`, `.weather`,
 * `.raining`. Nothing here depends on the crowd.
 *
 * Keys and the URL (`?time=17.5`, `?weather=rain`, `?clock=0`) are handled by ecs/systems/sky.js.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  const A = Rome.atmosphere;
  const U = A.uniforms;
  const deg = Math.PI / 180;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  const settings = {
    /** Latitude of Rome, and the sun's declination in June (the game is set in early summer). */
    latitude: 41.9,
    sunDeclination: 23,
    moonDeclination: 12,
    /** Hour of the game's start, in solar time, and the elongation of the moon from the sun that day (waxing gibbous). */
    startHour: 11,
    moonElongation: 140,
    /** Elongation gained per day, degrees (a month is 29.5 days). */
    moonStep: 360 / 29.5,
    /** Game hours per real second, for clock 0, 1, 2. */
    hoursPerSecond: [0, 1 / 60, 1 / 10],
    /** While the clock runs by itself, the night (sun below this many degrees) passes this many times faster. */
    nightDegrees: -2,
    nightSpeedUp: 14,
    /** Strength of the moon as a light, against the sun's S.sun. */
    moonLight: 0.69,
    /** Seconds weather takes to change. */
    weatherBlend: 8,
    /** Seconds rain takes to wet the ground, and to dry. */
    wetting: 25,
    drying: 150,
    /** Lightning in a full shower: seconds from one to the next, how much light it adds to the sky's, and seconds until the thunder. */
    storm: { every: [25, 75], light: 1.3, delay: [1.5, 5] },
    /** Strength of the rainbow. */
    bow: 0.4,
    /** Speed of the low cloud and of the high streaks, in metres a second and in noise units a second. */
    cloudSpeed: 22,
    cirrusSpeed: 0.0035,
    /** The wind (from the north-west) that the clouds and the smoke follow. */
    windDirection: [0.8, 0.6],
    /** The sky's light with the sun low, against a high one: long shadows cover the streets then, and the sky is all they get. */
    lowSky: 1.65,
    /**
     * Light passed down into lanes and narrow courts by their own walls: a share of the sun, in the colour of bounced
     * light but paler, and some of the night sky's. Open places and roofed ones get none.
     */
    lane: { sun: 0.27, night: 2.4 },
    /** How much the light at night is lifted by the camera's exposure. */
    nightExposure: 1.9,
    /**
     * Street-level light, eased in while the player walks (not flying). From the ground the eye
     * sees shade and shadow edges close up, so shadows need depth: a little less sky fill with the sun high (fill and
     * bounce are shares of the aerial values, negative = less; render/openness.js darkens lanes and wall feet), more contrast (negative = steeper), and tighter, crisper sun shadows (the shadow
     * map's normal bias and blur, which in the air are loose enough to detach shadows from their casters).
     * Set the numbers to 0 (and normalBias, radius to the aerial values 0.5, 2.5) to switch the mode off.
     */
    street: { fill: -0.1, bounce: 0, exposure: 0, contrast: -0.3, normalBias: 0.2, radius: 1.5, seconds: 0.6 },
    /** The haze by day as seen from high up: how far it turns to the blue of the low sky, and its sunny side to the other one. */
    aloft: { blue: 0.45, even: 0.7 },
  };

  /**
   * Weather presets. cover: share of sky under low cloud; fog: density of the air against clear; sunVis: how much
   * of the sun's disc and glare shows; direct: strength of the sun as a light; hemi: of the sky's light; grey: how
   * far colours drain to grey; dark: how dark cloud undersides are; rain: share of the rain drawn; cirrus: high
   * streaks; halo: ring round the sun; wind: stronger or lighter; gloom: how far sky, haze and light go down to the
   * even, cool grey of a rain cloud.
   */
  const WEATHER = {
    clear: { cover: 0.28, fog: 1.0, sunVis: 1, direct: 1, hemi: 1, grey: 0, dark: 0, rain: 0, cirrus: 0.55, halo: 0, wind: 1, wet: 0, gloom: 0 },
    hazy: { cover: 0.12, fog: 2.6, sunVis: 0.8, direct: 0.8, hemi: 1.12, grey: 0.35, dark: 0, rain: 0, cirrus: 0.95, halo: 1, wind: 0.6, wet: 0, gloom: 0 },
    overcast: { cover: 0.97, fog: 1.5, sunVis: 0.04, direct: 0.14, hemi: 1.8, grey: 0.8, dark: 0.5, rain: 0, cirrus: 0, halo: 0, wind: 1.3, wet: 0, gloom: 0.25 },
    rain: { cover: 1.0, fog: 2.5, sunVis: 0, direct: 0.05, hemi: 1.5, grey: 1.0, dark: 1.0, rain: 1, cirrus: 0, halo: 0, wind: 1.8, wet: 1, gloom: 1 },
  };
  /** The colour of the light under a rain cloud, about 1 bright. */
  const RAIN_TINT = [0.95, 1.0, 1.07];
  const WEATHER_NAMES = ['clear', 'hazy', 'overcast', 'rain'];
  const WEATHER_TITLE = { clear: 'Clear', hazy: 'Hazy', overcast: 'Overcast', rain: 'Rain shower' };

  /**
   * The palette's four times of day, by the sun's height in degrees. hemi: strength of the sky's light (times `lowSky` while
   * the sun is low). side: the same on faces turned to the sun's side of the sky and away from it (times the fillSun
   * and fillAway colours of the palette).
   */
  const STOPS = [
    { el: 14, suffix: '', day: 'Day', hemi: 1, gain: 1, side: [1.25, 0.95] },
    { el: 0, suffix: 'Dusk', day: 'Dusk', hemi: 1.25, gain: 1.05, side: [1.4, 0.85] },
    { el: -8, suffix: 'Twilight', day: 'Twilight', hemi: 0.6, gain: 1.35, side: [1.4, 0.9] },
    { el: -17, suffix: 'Night', day: 'Night', hemi: 0.3, gain: 1.0, side: [1, 1] }, // gain at night is applied through the night factor
  ];

  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();
  const grey = new THREE.Color();
  const luminance = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

  class Sky {
    /** `render` is the RenderContext (its sun, hemisphere light and post chain are driven from here). */
    constructor(render) {
      this.render = render;
      this.hour = settings.startHour;
      this.day = 0;
      this.clock = 1;
      this.weather = 'clear';
      this.w = Object.assign({}, WEATHER.clear);
      this.target = WEATHER.clear;
      this.wet = 0;
      this.sunElevation = 25;
      this.moonElevation = 0;
      this.daylight = 1;
      this.night = 0;
      this.raining = false;
      this.onChange = null;
      this._storm = { t: 0, next: 0, struck: -1e9, clap: Infinity, dir: new THREE.Vector3(0, 0.3, -1).normalize() };
      this._cloud = [0, 0];
      this._cirrus = [0, 0];
      this._sunDir = new THREE.Vector3();
      this._moonDir = new THREE.Vector3();
      this._light = new THREE.Color();
      this._hemiSky = new THREE.Color();
      this._hemiGround = new THREE.Color();
      this._ref0 = new THREE.Vector3();

      const q = new URLSearchParams(window.location.search);
      if (q.has('time')) {
        const t = q.get('time').split(':');
        this.hour = ((parseFloat(t[0]) + (t[1] ? parseFloat(t[1]) / 60 : 0)) % 24 + 24) % 24 || 0;
      }
      if (q.has('weather') && WEATHER[q.get('weather')]) this.setWeather(q.get('weather'), true);
      this._hold = false; // true while a night the person chose is shown at normal speed
      if (q.has('time')) this._hold = true;
      if (q.has('clock')) this.clock = Math.max(0, Math.min(2, parseInt(q.get('clock'), 10) || 0));

      // The reference light, for the factor sprites and smoke are lit by: the plan's early afternoon in clear weather.
      this._ambient(this._ref0, P.sun, A.settings.sun, P.skyLight, A.settings.hemisphere);
      this.update(0);
    }

    // ---- control

    /** Sets the time of day (0 to 24, solar time). */
    setHour(h) {
      this.hour = ((h % 24) + 24) % 24;
      this._hold = true;
      this._said();
    }

    /** Moves the clock by `h` hours (a day is counted when it passes midnight). */
    addHours(h) {
      this._hold = true;
      this._advance(h);
      this._said();
    }

    _advance(h) {
      let t = this.hour + h;
      while (t >= 24) { t -= 24; this.day++; }
      while (t < 0) { t += 24; this.day--; }
      this.hour = t;
    }

    /** Stopped, normal or fast. */
    cycleClock() {
      this.clock = (this.clock + 1) % 3;
      this._said();
    }

    /** Sets the weather by name; `now` skips the blend. */
    setWeather(name, now) {
      if (!WEATHER[name]) return;
      this.weather = name;
      this.target = WEATHER[name];
      if (now) { this.w = Object.assign({}, this.target); this.wet = this.target.wet; }
      this._said();
    }

    cycleWeather(step) {
      const i = WEATHER_NAMES.indexOf(this.weather);
      this.setWeather(WEATHER_NAMES[(i + (step || 1) + WEATHER_NAMES.length) % WEATHER_NAMES.length]);
    }

    isNight() { return this.night > 0.5; }

    /** 'HH:MM', for the HUD. */
    timeString() {
      const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60);
      return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    }

    /** 'Clear', 'Rain shower' and so on. */
    weatherTitle() { return WEATHER_TITLE[this.weather]; }

    /** One line of status: '14:30  clear  (clock running)'. */
    describe() {
      return this.timeString() + '  ' + this.weatherTitle().toLowerCase() + '  ' + ['clock stopped', 'clock running', 'clock fast'][this.clock]
        + '  (' + this.phaseName() + ')';
    }

    /** dawn, morning, midday, afternoon, golden hour, dusk, night: what the day is doing. */
    phaseName() {
      const el = this.sunElevation, rising = this.hour < 12;
      if (el < -12) return 'night';
      if (el < -1) return rising ? 'first light' : 'dusk';
      if (el < 9) return rising ? 'dawn' : 'golden hour';
      return Math.abs(this.hour - 12) < 1.5 ? 'midday' : rising ? 'morning' : 'afternoon';
    }

    _said() { if (this.onChange) this.onChange(this); }

    // ---- the storm

    /** How bright the lightning is now, 0 to 1: a stroke and a weaker one after it. Outside a full shower there is none. */
    _lightning(dt) {
      const s = this._storm, [least, most] = settings.storm.every;
      s.t += dt;
      if (this.w.rain < 0.8) s.next = s.t + least + Math.random() * (most - least);
      else if (s.t >= s.next) {
        const a = Math.random() * Math.PI * 2, [soon, late] = settings.storm.delay;
        s.struck = s.t;
        s.clap = s.t + soon + Math.random() * (late - soon);
        s.next = s.t + least + Math.random() * (most - least);
        s.dir.set(Math.cos(a), 0.3, Math.sin(a)).normalize();
      }
      const t = s.t - s.struck;
      return t > 1.5 ? 0 : Math.exp(-t * 9) + (t > 0.3 ? 0.55 * Math.exp((0.3 - t) * 6) : 0);
    }

    /** The way to the last lightning when its thunder arrives, once; else null. */
    thunder() {
      const s = this._storm;
      if (s.t < s.clap) return null;
      s.clap = Infinity;
      return s.dir;
    }

    // ---- the sky overhead

    /** Direction (east, up, south) of a body at hour angle h and declination dec, in degrees; fills `out`, returns elevation. */
    _body(out, H, dec) {
      const lat = settings.latitude * deg, d = dec * deg, h = H * deg;
      const east = -Math.cos(d) * Math.sin(h);
      const north = Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.cos(h) * Math.sin(lat);
      const up = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(h);
      out.set(east, up, -north).normalize();
      return Math.asin(Math.max(-1, Math.min(1, up))) / deg;
    }

    /** What an ordinary surface receives: sun colour and strength, sky colour and strength, summed into one rgb. */
    _ambient(out, lightHex, lightI, skyHex, hemiI) {
      tmpA.set(lightHex);
      tmpB.set(skyHex);
      out.set(
        tmpA.r * lightI * 0.35 + tmpB.r * hemiI * 0.65,
        tmpA.g * lightI * 0.35 + tmpB.g * hemiI * 0.65,
        tmpA.b * lightI * 0.35 + tmpB.b * hemiI * 0.65
      );
    }

    /** The colour of palette entry `name` for the sun's height, written into `out` (linear). */
    _tone(out, name, stops) {
      const [a, b, t] = stops;
      const key = (stop) => { const k = P[name + stop.suffix]; return k !== undefined ? k : P[name + stop.day]; };
      out.set(key(a));
      if (t > 0) out.lerp(tmpB.set(key(b)), t);
      return out;
    }

    _stops(el) {
      for (let i = 0; i < STOPS.length - 1; i++) {
        const a = STOPS[i], b = STOPS[i + 1];
        if (el >= b.el) return [a, b, smooth(0, 1, (a.el - el) / (a.el - b.el))];
      }
      const n = STOPS.length - 1;
      return [STOPS[n], STOPS[n], 0];
    }

    /** Advances the clock and the weather by `dt` seconds and writes everything the renderer reads. */
    update(dt) {
      const ctx = this.render, look = Rome.looks.now;
      // -- street-level light eases in and out as the player lands and takes off
      const sk = settings.street;
      this.street = (this.street || 0) + ((this.onFoot ? 1 : 0) - (this.street || 0)) * (dt > 0 ? 1 - Math.exp(-dt / sk.seconds) : 1);
      // -- clock
      if (dt > 0 && this.clock) {
        // Left to itself the clock hurries through the night; a night the person set is lived at normal speed until the sun is up.
        let speed = settings.hoursPerSecond[this.clock];
        if (this.sunElevation > 0) this._hold = false;
        if (this.sunElevation < settings.nightDegrees && !this._hold) speed *= settings.nightSpeedUp;
        this._advance(speed * dt);
      }
      // -- weather blend
      const k = dt > 0 ? 1 - Math.exp(-dt / (settings.weatherBlend / 3)) : 1;
      const w = this.w, T = this.target;
      for (const key in T) if (key !== 'wet') w[key] += (T[key] - w[key]) * k;
      const rate = T.wet > this.wet ? 1 / settings.wetting : 1 / settings.drying;
      this.wet += Math.sign(T.wet - this.wet) * Math.min(Math.abs(T.wet - this.wet), dt * rate);
      this.raining = w.rain > 0.3;
      const g = w.grey;

      // -- sun and moon
      const H = (this.hour - 12) * 15;
      const el = (this.sunElevation = this._body(this._sunDir, H, settings.sunDeclination));
      const elong = settings.moonElongation + this.day * settings.moonStep;
      const elM = (this.moonElevation = this._body(this._moonDir, H - elong, settings.moonDeclination));
      const illum = (1 - Math.cos(elong * deg)) / 2;

      // -- which one lights the ground, and how strongly
      const sunI = A.settings.sun * smooth(-2, 8, el) * w.direct;
      const moonI = A.settings.sun * settings.moonLight * illum * smooth(0, 12, elM) * smooth(1, -8, el) * (1 - 0.8 * g);
      const useSun = sunI >= moonI && (sunI > 0.01 || el >= elM);
      const lightDir = useSun ? this._sunDir : this._moonDir;
      const lightI = useSun ? sunI : moonI;
      const stops = this._stops(el);

      // -- the light colour
      const light = this._light;
      if (useSun) this._tone(light, 'sun', stops); else light.set(P.moonLight);
      this._tone(this._hemiSky, 'skyLight', stops);
      this._tone(this._hemiGround, 'groundLight', stops);
      const nightK = smooth(-2, -15, el);
      const hemiK = lerp(stops[0].hemi, stops[1].hemi, stops[2]) * w.hemi;
      const st = settings.street, sg = this.street || 0; // 0 in the air, 1 on foot
      const low = lerp(1, settings.lowSky, smooth(38, 10, el) * smooth(-12, 0, el));
      const shade = sg * smooth(2, 25, el); // the walking cut is for a high sun: with a low one shade is most of the view
      const gloom = w.gloom, dim = (k) => 1 - (1 - k) * gloom * (1 - 0.6 * nightK); // `k`: what is left of a light by day under a rain cloud
      const flash = this._lightning(dt) * (1 - 0.5 * nightK); // the eye is open wider at night
      const hemiI = A.settings.hemisphere * (hemiK * low * (1 + st.fill * shade) * dim(0.95) * (1 + 0.6 * gloom * nightK) // a night of rain has no moon, and still has to be walked in
        + settings.storm.light * flash);
      for (const c of [this._hemiSky, this._hemiGround]) { // no blue sky, so no blue light on what looks up
        const l = luminance(c);
        c.lerp(grey.setRGB(l * RAIN_TINT[0], l * RAIN_TINT[1], l * RAIN_TINT[2]), 0.8 * gloom);
      }
      this.night = nightK;
      this.daylight = smooth(-4, 10, el);

      if (ctx.sun) {
        ctx.sun.color.copy(light);
        ctx.sun.intensity = lightI * look.sun;
        ctx.hemisphere.color.copy(this._hemiSky);
        ctx.hemisphere.groundColor.copy(this._hemiGround);
        ctx.hemisphere.intensity = hemiI * look.fill;
        ctx.sun.shadow.normalBias = lerp(0.5, st.normalBias, sg);
        ctx.sun.shadow.radius = lerp(2.5, st.radius, sg) * look.edge;
      }
      U.uLightDir.value.copy(lightDir);
      U.uSunPos.value.copy(this._sunDir);
      U.uMoonPos.value.copy(this._moonDir);
      const rel = lightI / A.settings.sun;
      U.uLightColor.value.set(light.r * rel, light.g * rel, light.b * rel);

      // -- colours of air and sky: the time of day, then drained by weather
      const desat = (c, amount, lift) => {
        const l = luminance(c);
        c.lerp(grey.setRGB(l, l, l), amount);
        if (lift) c.multiplyScalar(lift);
        return c;
      };
      const put = (uniform, name, scale, amount, lift) => {
        const c = desat(this._tone(tmpA, name, stops), amount === undefined ? g * 0.85 : amount, lift);
        uniform.value.set(c.r * scale, c.g * scale, c.b * scale);
      };
      const s = A.settings;
      put(U.uHazeShade, 'hazeShade', s.hazeShade, undefined, 1 + g * 0.12);
      put(U.uHazeSun, 'hazeSun', s.hazeSun);
      // with no sun, there is no brighter side to the haze
      U.uHazeSun.value.lerp(U.uHazeShade.value, Math.min(1, g * 0.85));
      put(U.uHazeLow, 'smoke', 1);
      put(U.uGlow, 'sunGlow', s.glow * (1 - 0.8 * g));
      const aloft = U.uAloft.value;
      put(U.uSkyZenith, 'skyZenith', s.sky, g * 0.8, 1 + g * 0.5);
      put(U.uSkyMid, 'skyMid', s.sky, g * 0.9, 1 + g * 0.35);
      if (aloft > 0) { // from above, distance is blue by day: the yellow of the haze is the dust of the streets
        const k = aloft * lerp(0.35 * smooth(-4, 4, el), 1, smooth(4, 24, el)) * (1 - g);
        U.uHazeShade.value.lerp(U.uSkyMid.value, settings.aloft.blue * k);
        U.uHazeSun.value.lerp(U.uHazeShade.value, settings.aloft.even * k);
        U.uGlow.value.multiplyScalar(1 - 0.65 * aloft); // the glare in it as well, or a low sun drowns half the view
      }
      put(U.uSunColor, 'sunGlow', 1, 0);
      put(U.uHorizon, 'horizon', 1, g * 0.8);
      put(U.uCloudLit, 'cloud', 1.5, g * 0.7, 1 - 0.35 * w.dark);
      put(U.uCloudShade, 'cloudShade', 1.2, g * 0.6, 1 - 0.3 * w.dark);
      if (look.gold) for (const uniform of [U.uHazeShade, U.uHazeSun, U.uHazeLow, U.uHorizon]) { // golden dust, by day (render/looks.js)
        const c = uniform.value, k = look.gold * this.daylight * (1 - g);
        c.set(c.x * (1 + 0.16 * k), c.y * (1 + 0.05 * k), c.z * (1 - 0.17 * k));
      }
      if (gloom > 0.001) {
        for (const [uniform, k] of [[U.uHazeShade, 0.78], [U.uHazeSun, 0.78], [U.uSkyZenith, 0.6], [U.uSkyMid, 0.65], [U.uHorizon, 0.7], [U.uCloudLit, 0.72], [U.uCloudShade, 0.85]]) {
          const c = uniform.value, l = (c.x * 0.2126 + c.y * 0.7152 + c.z * 0.0722) * dim(k), t = 0.85 * gloom;
          c.multiplyScalar(dim(k)).set(lerp(c.x, l * RAIN_TINT[0], t), lerp(c.y, l * RAIN_TINT[1], t), lerp(c.z, l * RAIN_TINT[2], t));
        }
      }
      U.uMoonColor.value.set(...tmpA.set(P.moonDisc).toArray());
      // the bounced sunlight scales with the light that is bounced
      this._tone(tmpA, 'bounce', stops);
      const bk = s.bounce * Math.min(1, rel) * (1 + st.bounce * shade) * look.bounce;
      U.uBounce.value.set(tmpA.r * bk, tmpA.g * bk, tmpA.b * bk);
      const ls = A.settings.sun * settings.lane.sun * look.fill * Math.min(1, rel), ln = settings.lane.night * nightK;
      desat(tmpA, 0.45);
      U.uLane.value.set(tmpA.r * ls + this._hemiSky.r * ln, tmpA.g * ls + this._hemiSky.g * ln, tmpA.b * ls + this._hemiSky.b * ln);
      U.uBounceDir.value.set(-lightDir.x, -0.6, -lightDir.z).normalize();

      // the two sides of the sky; under cloud there is hardly a difference
      const sideOf = (uniform, name, i) => {
        const c = this._tone(tmpA, name, stops), k = lerp(stops[0].side[i], stops[1].side[i], stops[2]), even = g * 0.85;
        uniform.value.set(lerp(c.r * k, 1, even), lerp(c.g * k, 1, even), lerp(c.b * k, 1, even));
      };
      sideOf(U.uFillSun, 'fillSun', 0);
      sideOf(U.uFillAway, 'fillAway', 1);

      // Rain is as thick to look through in the clear air of max render (`uClear`) as in any other.
      U.uFogMul.value = w.fog * look.air * lerp(1, 1 / U.uClear.value, 0.8 * w.rain);
      U.uCloudCover.value = w.cover;
      U.uCloudDark.value = w.dark;
      U.uCirrus.value = w.cirrus;
      U.uSunVis.value = w.sunVis;
      U.uHalo.value = w.halo * (1 - g * 0.3);
      U.uNight.value = nightK;
      U.uStars.value = smooth(-6, -16, el) * (1 - 0.95 * smooth(0.3, 0.9, w.cover));
      U.uMoonVis.value = lerp(0.3, 1, nightK) * (1 - 0.9 * smooth(0.2, 0.95, w.cover));
      U.uMoonLit.value = illum;
      U.uWet.value = this.wet;
      U.uRain.value = w.rain;
      U.uFlash.value.copy(this._storm.dir).multiplyScalar(flash);
      U.uBow.value = settings.bow * smooth(0.2, 0.8, this.wet) * w.sunVis * (1 - w.rain) * smooth(42, 34, el) * smooth(-1, 3, el);
      U.uWindows.value = smooth(4, -6, el);
      U.uLamp.value = smooth(2, -8, el);
      // Shops open in the hour after sunrise and close from sunset into the dusk; lamps burn until the rooms are light.
      const rising = this.hour < 12;
      U.uShopShut.value = rising ? smooth(13, 3, el) : smooth(2, -9, el);
      U.uShopLamp.value = rising ? smooth(14, 4, el) : smooth(5, -4, el);
      U.uSkyTime.value = Rome.clock.t;

      // -- clouds and wind drift together
      const wd = settings.windDirection, wind = w.wind;
      const cs = settings.cloudSpeed * wind * 0.00052 * dt;
      this._cloud[0] -= wd[0] * cs;
      this._cloud[1] -= wd[1] * cs;
      U.uCloudOffset.value.set(this._cloud[0], this._cloud[1]);
      this._cirrus[0] += settings.cirrusSpeed * wind * dt;
      this._cirrus[1] += settings.cirrusSpeed * 0.3 * wind * dt;
      U.uCloudOffset2.value.set(this._cirrus[0], this._cirrus[1]);
      if (Rome.particleSettings) {
        Rome.particleSettings.windNow = [wd[0] * 1.1 * wind, wd[1] * 1.1 * wind];
      }

      // -- what a lit surface gets, against the reference afternoon, for sprites, smoke and birds
      this._ambientNow(light, lightI, this._hemiSky, hemiI, U.uSkyLight.value);

      // -- the picture: brighter eye at night, bluer, a little more bloom for the lamps
      const post = ctx.post;
      const gain = lerp(lerp(stops[0].gain, stops[1].gain, stops[2]), settings.nightExposure, nightK) * (1 + 0.08 * g) * (1 + st.exposure * sg);
      if (post) {
        const ps = post.settings, u = post.finalMat.uniforms;
        u.uExposure.value = ps.exposure * gain * look.gain;
        u.uBloom.value = ps.bloom * look.bloom * (1 + 1.4 * nightK + 0.3 * smooth(6, 0, el));
        u.uContrast.value = ps.contrast * look.contrast * (1 - st.contrast * sg);
        u.uSaturation.value = ps.saturation * look.saturation * (1 - 0.3 * nightK - 0.25 * g);
        u.uVignette.value = ps.vignette * look.vignette * (1 + 0.5 * nightK);
      } else {
        ctx.renderer.toneMappingExposure = 0.92 * gain;
      }
    }

    /** Fills `out` (a Vector3) with ambient light relative to the reference; see `uSkyLight`. */
    _ambientNow(lightColor, lightI, skyColor, hemiI, out) {
      const r = this._ref0;
      const f = (c, a) => Math.min(1.2, Math.max(0.03, (lightColor[c] * lightI * 0.35 + skyColor[c] * hemiI * 0.65) / (r[a] || 1)));
      out.set(f('r', 'x'), f('g', 'y'), f('b', 'z'));
    }
  }

  Rome.Sky = Sky;
  Rome.skySettings = settings;
  Rome.weathers = WEATHER;
  Rome.weatherTitles = WEATHER_TITLE;
  Rome.weatherNames = WEATHER_NAMES;
})(window.Rome);
