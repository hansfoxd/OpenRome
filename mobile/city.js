/**
 * The city on a phone or a tablet: flying and walking with two thumbs, a compass, the names of the buildings, a map, and the
 * people, the sounds, the hours and the weather of the game.
 *
 * Nothing is built here. The game makes the city on the spot, which asks more memory than most phones have; this page shows
 * what the game's own generators made, packed by `node tools/mobile/pack.js` into data/. Pack it again when the city has
 * changed. Collision and the walking body are the game's own files (world/collision.js, ecs/systems/player.js), so one walks,
 * climbs stairs and slides along walls here as there.
 *
 * tiles.js brings the pieces of the city, shaders.js draws them, life.js is what moves and sounds in it, things.js what stands in it as copies, map.js is the map and
 * tours.js the guided tours, panels.js the names, the cards and the options, graffiti.js writing on the walls. This file is the rest.
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone;
  const $ = (id) => document.getElementById(id);
  const TOP = 420; // m: how high one may fly
  const FLIGHT = { slow: 14, fast: 52, rise: 0.6, ease: 4.5 }; // m/s near things and high over them, the share of it up and down; 1/s
  const LOOK = { turn: 0.0046, tilt: 0.0036, quick: 0.6, ease: 26, glide: 5.5 }; // radians a pixel, more of it for a quick swipe; 1/s: how soon the view follows, and how soon it comes to rest
  const STICK = { rest: 0.1, curve: 1.5 }; // the share of the way that does nothing, and how gently it begins
  const HIGH = 18; // m over what stands there from which a walker falls by the game's own rules
  const HOUSE = 45; // m from which an ordinary house, shop or store says what it is; a landmark does as far as one sees it
  const STEEP = 1.5; // radians up or down that one can look
  // For who has not used both thumbs at once yet: how far they can look up or down, so that a stroke of one finger never leaves them with nothing but sky; radians a second that the stick
  // then turns the view, and 1/s with which it comes down to the horizon as they walk.
  const ONE = { steep: 0.6, turn: 1.7, level: 1.2 };
  const params = new URLSearchParams(location.search);
  const say = (text, at) => { $('say').textContent = text; if (at !== undefined) $('bar').firstChild.style.width = Math.round(at * 100) + '%'; };

  /** The pictures of the surfaces, one layer each, without the weather on walls (the last layers), which the materials here do not draw. */
  async function surfaces(renderer) {
    const list = Rome.data.get('textures').layers.filter((l) => !l.wear), S = 512, texels = new Uint8Array(S * S * 4 * list.length), pad = document.createElement('canvas');
    pad.width = pad.height = S;
    const ctx = pad.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < list.length; i++) {
      const img = new Image();
      img.src = list[i].uri;
      await img.decode();
      ctx.clearRect(0, 0, S, S);
      ctx.drawImage(img, 0, 0, S, S);
      texels.set(ctx.getImageData(0, 0, S, S).data, i * S * S * 4);
    }
    const array = new THREE.DataArrayTexture(texels, S, S, list.length);
    Object.assign(array, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true });
    array.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    array.onUpdate = () => { array.image.data = null; };
    return array;
  }

  /** A JPEG among the bytes as a texture. */
  async function picture(bin, from, size) {
    const img = new Image(), url = URL.createObjectURL(new Blob([bin.slice(from, from + size)], { type: 'image/jpeg' }));
    img.src = url;
    await img.decode();
    const texture = new THREE.Texture(img);
    texture.flipY = false;
    texture.needsUpdate = true;
    texture.onUpdate = () => { URL.revokeObjectURL(url); };
    return texture;
  }

  /** What lies on the ground, by square, as colours. */
  function covering(head, bin) {
    const { W, H } = head.map, cells = new Uint8Array(W * H * 4), tint = head.types.map((t) => t && t[1].map((v) => Math.round(Math.sqrt(v) * 255)));
    for (let i = 0; i < W * H; i++) {
      const t = bin[head.cover + i];
      if (t > 1 && t !== head.own && tint[t]) { cells.set(tint[t], i * 4); cells[i * 4 + 3] = 255; }
    }
    const cover = new THREE.DataTexture(cells, W, H);
    cover.magFilter = cover.minFilter = THREE.LinearFilter;
    cover.needsUpdate = true;
    cover.onUpdate = () => { cover.image.data = null; };
    return cover;
  }

  /** The grade of the highest surface over each square, for the city from afar. */
  function certainty(head, bin) {
    const [at, w, h] = head.sure, map = new THREE.DataTexture(bin.slice(at, at + w * h), w, h, THREE.RedFormat);
    map.unpackAlignment = 1;
    map.needsUpdate = true;
    map.onUpdate = () => { map.image.data = null; };
    return map;
  }

  /** The player: the game's own body on the game's own solids, moved by `wish` { x, y: the stick, up }. */
  class Walker {
    constructor(head, tiles, solids, land, high) {
      const C = Rome.C, M = head.map, x1 = M.x0 + M.W * M.cell, z1 = M.z0 + M.H * M.cell;
      Object.assign(this, { tiles, high, wish: { x: 0, y: 0, up: 0, jump: false } });
      this.t = C.Transform();
      this.v = C.Velocity();
      this.body = C.Body({ curHeight: 1.8 });
      this.player = C.PlayerControlled({ flying: true });
      this.eye = C.CameraTarget({ eyeHeight: 1.65 });
      const bare = (x, z) => land.groundAt(x, z, 1e4);
      const terrain = { // where the ground is cut away under a building there is nothing but the floor
        heightAt: (x, z) => { const h = bare(x, z); if (h > -1e4) return h; const g = tiles.grounds.find((q) => x >= q.min[0] && x <= q.max[0] && z >= q.min[2] && z <= q.max[2]); return g ? g.min[1] : 0; },
        covered: (x, z) => bare(x, z) === -Infinity,
      };
      this.terrain = terrain;
      const plan = { hold: (p) => { p.x = Math.max(M.x0 + 5, Math.min(x1 - 5, p.x)); p.z = Math.max(M.z0 + 5, Math.min(z1 - 5, p.z)); } };
      this.system = new Rome.systems.PlayerBodySystem(plan, terrain, solids);
      this.system.solidRound = (x, z) => tiles.solidRound(x, z);
      const parts = { PlayerControlled: this.player, Body: this.body, Transform: this.t, Velocity: this.v, CameraTarget: this.eye };
      this.world = { each: (names, use) => use(1, ...names.map((n) => parts[n])), first: (names) => [1, ...names.map((n) => parts[n])], get: (id, name) => parts[name] };
    }

    get flying() { return this.player.flying; }

    /** From the air one drops straight down, from the ground one rises. */
    set flying(on) {
      this.player.flying = on;
      this.body.grounded = false;
      this.body.fastFall = !on;
      this.v.x = this.v.z = 0;
      this.v.y = on ? 7 : 0;
    }

    update(dt) {
      const { t, v, wish, body, player } = this, sin = Math.sin(t.yaw), cos = Math.cos(t.yaw), fwd = -wish.y, side = wish.x;
      if (player.flying) {
        // Level, as in the game: one looks down at the city without sinking into it.
        const over = Math.max(0, t.y - this.high(t.x, t.z)), speed = FLIGHT.slow + Math.min(FLIGHT.fast - FLIGHT.slow, over * 0.55), k = 1 - Math.exp(-dt * FLIGHT.ease);
        v.x += ((sin * fwd + cos * side) * speed - v.x) * k;
        v.z += ((-cos * fwd + sin * side) * speed - v.z) * k;
        v.y += (wish.up * FLIGHT.rise * speed - v.y) * k;
      } else if (t.y > this.high(t.x, t.z) + HIGH && !body.grounded) { // the walls and floors down there are not loaded yet: sink towards them
        const y = t.y - this.high(t.x, t.z) - HIGH;
        v.y += (-Math.min(90, 14 + y * 1.6) - v.y) * (1 - Math.exp(-dt * 5));
        t.y += Math.max(-y, v.y * dt);
        return;
      } else {
        const m = Math.min(1, Math.hypot(fwd, side)), pace = m < 0.6 ? (m / 0.6) * player.walkSpeed : player.walkSpeed + ((m - 0.6) / 0.4) * (player.runSpeed - player.walkSpeed), k = m > 0.04 ? pace / m : 0;
        body.wishX = (sin * fwd + cos * side) * k;
        body.wishZ = (-cos * fwd + sin * side) * k;
        body.wishJump = wish.jump;
      }
      this.system.update(dt, this.world);
      t.y = Math.min(TOP, t.y);
    }
  }

  /** Where one looks: the view follows the finger softly, and glides on a little after a swipe. `turn` is the stick's part in it, -1 to 1, and `ahead` whether one walks on by it. */
  class Gaze {
    constructor(t) { Object.assign(this, { t, x: 0, y: 0, vx: 0, vy: 0, turn: 0, ahead: false }); }

    /** A finger went (dx, dy) pixels, at (vx, vy) pixels a second: the view turns the way it goes. */
    drag(dx, dy, vx, vy) {
      const more = 1 + LOOK.quick * Math.min(1, Math.max(0, (Math.hypot(vx, vy) - 300) / 1200));
      this.x += dx * LOOK.turn * more;
      this.y -= dy * LOOK.tilt * more;
      this.vx = this.vy = 0;
    }

    /** The finger left at (vx, vy) pixels a second. */
    leave(vx, vy) {
      if (Math.hypot(vx, vy) < 180) return;
      const most = 3.5;
      this.vx = Math.max(-most, Math.min(most, vx * LOOK.turn));
      this.vy = Math.max(-most, Math.min(most, -vy * LOOK.tilt)) * 0.6;
    }

    stop() { this.x = this.y = this.vx = this.vy = 0; }

    update(dt) {
      const { t } = this, k = 1 - Math.exp(-dt * LOOK.ease), rest = Math.exp(-dt * LOOK.glide), far = (1 - rest) / LOOK.glide;
      const most = phone.kept.thumbs ? STEEP : ONE.steep, was = t.pitch; // whoever looks further already is not pulled back
      t.yaw += this.x * k + this.vx * far + this.turn * ONE.turn * dt;
      t.pitch = Math.max(Math.min(was, -most), Math.min(Math.max(was, most), was + this.y * k + this.vy * far));
      if (this.ahead && t.pitch > 0) t.pitch *= Math.exp(-dt * ONE.level);
      this.x -= this.x * k;
      this.y -= this.y * k;
      this.vx *= rest;
      this.vy *= rest;
    }
  }

  /**
   * The two thumbs: in the left half a stick wherever one comes down, and everywhere else a drag looks round, also one that began on a button.
   * Many begin with one finger, and with the stick alone could only go where they look: until both were down at once, its sideways push turns the view, and then it steps aside.
   */
  class Thumbs {
    constructor(canvas, me, gaze, tap) {
      const { wish } = me, stick = $('stick'), knob = $('knob'), held = new Map(), knows = { move: false, look: false };
      this.keys = new Set(); // for a try on a computer
      const learnt = (what) => { if (!knows[what]) { knows[what] = true; $('how-' + what).classList.add('off'); } };
      const seat = (h) => { stick.style.transform = 'translate(' + (h.x0 - stick.offsetLeft - stick.offsetWidth / 2) + 'px,' + (h.y0 - stick.offsetTop - stick.offsetHeight / 2) + 'px)'; };
      const push = (h, e) => {
        const R = stick.offsetWidth / 2 - 8;
        let x = e.clientX - h.x0, y = e.clientY - h.y0;
        const l = Math.hypot(x, y), over = l - R;
        if (over > 0) { // the stick comes along, so that turning back answers at once
          h.x0 += (x / l) * over;
          h.y0 += (y / l) * over;
          x *= R / l;
          y *= R / l;
          seat(h);
        }
        const m = Math.min(1, l / R), k = m > STICK.rest ? ((m - STICK.rest) / (1 - STICK.rest)) ** STICK.curve / Math.max(1e-6, Math.min(l, R)) : 0;
        const alone = !phone.kept.thumbs;
        wish.x = alone ? 0 : x * k;
        wish.y = y * k;
        gaze.turn = alone ? x * k : 0;
        gaze.ahead = alone && !me.flying && wish.y < -0.2;
        knob.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        if (m > 0.5) learnt('move');
      };
      const letGo = () => { wish.x = wish.y = gaze.turn = 0; gaze.ahead = false; knob.style.transform = stick.style.transform = ''; stick.classList.remove('held'); };
      const finger = (e, drive) => ({ drive, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, vx: 0, vy: 0, t: e.timeStamp, last: e.timeStamp, far: 0, wide: 0 });
      const looks = (h, e) => {
        const dx = e.clientX - h.x, dy = e.clientY - h.y, s = Math.max(0.004, (e.timeStamp - h.last) / 1000), k = Math.min(1, s * 25);
        h.vx += (dx / s - h.vx) * k;
        h.vy += (dy / s - h.vy) * k;
        gaze.drag(dx, dy, h.vx, h.vy);
        h.wide += Math.abs(dx);
        if (h.wide > 40) learnt('look');
        if (h.far > 40 && !phone.kept.thumbs && [...held.values()].some((o) => o.drive)) { phone.keep({ thumbs: true }); gaze.turn = 0; gaze.ahead = false; }
      };
      const moved = (h, e, use) => {
        h.far += Math.hypot(e.clientX - h.x, e.clientY - h.y);
        use(h, e);
        h.x = e.clientX;
        h.y = e.clientY;
        h.last = e.timeStamp;
      };
      const left = (h, e) => { if (e.timeStamp - h.last < 70) gaze.leave(h.vx, h.vy); };
      canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (e.isPrimary && held.size) { held.clear(); letGo(); } // the first finger on the glass: whatever was held went without a word
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that is already gone */ }
        const h = finger(e, e.clientX < innerWidth / 2 && ![...held.values()].some((o) => o.drive));
        held.set(e.pointerId, h);
        if (h.drive) { seat(h); stick.classList.add('held'); } else gaze.stop();
      });
      canvas.addEventListener('pointermove', (e) => { const h = held.get(e.pointerId); if (h) moved(h, e, h.drive ? push : looks); });
      const lift = (e) => {
        const h = held.get(e.pointerId);
        if (!h) return;
        held.delete(e.pointerId);
        if (h.drive) letGo(); else left(h, e);
        if (e.type === 'pointerup' && h.far < 12 && e.timeStamp - h.t < 350) tap(e.clientX, e.clientY);
      };
      canvas.addEventListener('pointerup', lift);
      canvas.addEventListener('pointercancel', lift);
      addEventListener('contextmenu', (e) => e.preventDefault());

      const hold = (id, on, off) => {
        const b = $(id);
        let h = null;
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); h = finger(e, false); on(); });
        b.addEventListener('pointermove', (e) => { if (h) moved(h, e, looks); });
        for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, (e) => { if (!h) return; left(h, e); h = null; b.classList.remove('down'); off(); });
      };
      hold('up', () => { wish.up = 1; }, () => { wish.up = 0; });
      hold('down', () => { wish.up = -1; }, () => { wish.up = 0; });
      hold('jump', () => { wish.jump = true; }, () => { wish.jump = false; });

      const { keys } = this, axis = (a, b) => (keys.has(b) ? 1 : 0) - (keys.has(a) ? 1 : 0), read = () => { wish.x = axis('KeyA', 'KeyD'); wish.y = axis('KeyW', 'KeyS'); wish.up = axis('KeyQ', 'KeyE'); wish.jump = keys.has('Space'); };
      addEventListener('keydown', (e) => { if (!e.ctrlKey && !e.metaKey) { keys.add(e.code); read(); } });
      addEventListener('keyup', (e) => { keys.delete(e.code); read(); });
      addEventListener('blur', () => { keys.clear(); held.clear(); wish.up = 0; wish.jump = false; letGo(); });
    }
  }

  async function start() {
    if (!window.ROME_TILES) { // not packed here (tools/mobile/pack.js): on a computer the game itself, which has nothing for thumbs
      if (!matchMedia('(pointer: coarse)').matches) { location.replace('index.html?full'); return; }
      const told = $('welcome').querySelector('p');
      $('welcome').classList.add('away');
      told.textContent = 'The version for phones and tablets is being updated. Try again in a few minutes, or play OpenRome on a PC.';
      $('enter').textContent = 'Try again';
      $('enter').addEventListener('click', () => location.reload());
    }
    $('welcome').hidden = false;
    if (!window.ROME_TILES) return;
    try { new DecompressionStream('deflate-raw'); } catch (e) { say('This browser is too old for the city. Update the device (an iPhone or iPad needs iOS 16.4 or later), or play OpenRome on a PC.'); return; }
    const { head, bin, meshes } = await phone.shared(), M = head.map;
    say('Laying out the streets', 0.15);
    const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders do the film curve themselves
    phone.install(renderer, 6000);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, 0.25, 6000);
    scene.matrixWorldAutoUpdate = false;
    scene.fog = new THREE.Fog(0xffffff); // its values are not read (render/atmosphere.js)
    camera.rotation.order = 'YXZ';

    const sizes = new Float32Array(32).fill(3);
    sizes.set(head.sizes);
    const shared = { uTex: { value: await surfaces(renderer) }, uSize: { value: sizes }, uBare: { value: 0 }, uSure: { value: 0 }, uSureMap: { value: certainty(head, bin) }, uPhoto: { value: null }, uCover: { value: covering(head, bin) }, uCoverBox: { value: new THREE.Vector4(M.x0, M.z0, 1 / (M.W * M.cell), 1 / (M.H * M.cell)) } };
    const mat = phone.materials(head, shared), shadows = new phone.Shadows(renderer, scene, mat, shared), light = phone.light(scene, head), kept = phone.kept;
    const photo = (shared.uPhoto.value = await picture(bin, head.photo[0], head.photo[1]));
    photo.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const solids = new Rome.CollisionWorld(), land = new Rome.CollisionWorld(), tiles = new phone.Tiles(scene, mat, solids, land, (min, max) => shadows.touch(min, max));

    const open = new THREE.Group(), beyond = new THREE.Group();
    meshes.water.forEach((c, i) => { land.add('water' + i, phone.solidOf({ pos: c.pos, index: c.index, min: c.min, s: c.s })); open.add(phone.mesh(c, mat.city)); });
    meshes.beyond.forEach((c, i) => { if (i !== head.ring) beyond.add(phone.mesh(c, mat.city)); });
    const outside = phone.outside(head, meshes.beyond[head.ring], camera.far), { hills, country, near } = outside;
    const clock = Rome.clock, sky = (Rome.sky = new Rome.Sky(light));
    if (!params.has('time')) sky.setHour(kept.hour);
    if (!params.has('weather')) sky.setWeather(kept.weather, true);
    if (!params.has('clock')) sky.clock = kept.passing ? 1 : 0;

    // The highest surface over every square, and the landmark, or the sort of ordinary building, that it belongs to.
    const tall = bin.subarray(M.h, M.h + M.W * M.H), whose = bin.subarray(M.o, M.o + M.W * M.H), sorts = bin.subarray(head.sorts, head.sorts + M.W * M.H);
    const skyline = phone.skyline(M, tall, mat.skyline);
    scene.add(mat.sky, hills, country, near, open, beyond, skyline);
    scene.updateMatrixWorld(true);
    const cellOf = (x, z) => { const i = Math.floor((x - M.x0) / M.cell), j = Math.floor((z - M.z0) / M.cell); return i < 0 || j < 0 || i >= M.W || j >= M.H ? -1 : j * M.W + i; };
    const high = (x, z) => { const k = cellOf(x, z); return k < 0 ? 0 : tall[k] * M.step; };

    const me = new Walker(head, tiles, solids, land, high), t = me.t, S = head.spawn;
    t.x = S.x;
    t.z = S.z;
    t.y = S.ground + (S.fly ? S.height || 0 : 0);
    t.yaw = (S.headingDeg * Math.PI) / 180;
    t.pitch = (S.pitchDeg * Math.PI) / 180;
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch']) if (params.has(k)) t[k] = parseFloat(params.get(k));
    me.flying = !!S.fly && !params.has('walk');

    const life = new phone.Life({ scene, camera, renderer, canvas, head, shared, tall, solids, me, kinds: bin.slice(head.cover, head.cover + M.W * M.H) });
    const sight = phone.sight(head.bounds, me.terrain, camera, outside);
    const game = phone.game({ scene, camera, renderer, head, bin, solids, me, life, copies: mat.copies, shadows }), things = new phone.Things(game, { me, life, shadows, tiles });
    const casting = [tiles.ground, open, beyond, near, country, skyline, mat.sky, hills, life.all, game.still]; // all but the city: they cast no shadows

    // ---- names ----
    const walls = new phone.Walls({ camera, solids, me, life });
    const panels = new phone.Panels({ head, life, sky, walls, sure: shared.uSure }), ray = new THREE.Vector3();
    /** The number in the names of the building seen through the point (x, y) of the view, -1 to 1 across and up, or 0. An ordinary one counts up to `near` m away. */
    function look(x, y, near) {
      ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      const o = camera.position;
      for (let d = 0.5; d < 900; d += d < 60 ? 0.6 : 1.4) {
        const k = cellOf(o.x + ray.x * d, o.z + ray.z * d);
        if (k < 0) return 0;
        if (o.y + ray.y * d <= tall[k] * M.step) return whose[k] || (sorts[k] && d < near ? head.houses + sorts[k] : 0);
      }
      return 0;
    }
    let tapped = 0, lost = 0;
    const tap = (x, y) => { const n = look((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 300); if (n) { tapped = performance.now() + 5000; panels.name(n); } };

    // ---- controls ----
    const gaze = new Gaze(t), thumbs = new Thumbs(canvas, me, gaze, tap);
    /** Shows which of walking and flying is on, and the buttons for it. */
    const mode = () => {
      for (const [id, on] of [['fly', me.flying], ['walk', !me.flying]]) $(id).setAttribute('aria-pressed', on);
      $('up').hidden = $('down').hidden = !me.flying;
      $('jump').hidden = me.flying;
    };
    for (const id of ['fly', 'walk']) $(id).addEventListener('click', () => { if (me.flying !== (id === 'fly')) { me.flying = id === 'fly'; mode(); } });
    mode();

    /** To a place on the map: in the air before it, looking at it. */
    function travel({ x, z, half }) {
      const off = half ? half + 60 : 0, from = off ? Math.atan2(t.x - x, t.z - z) : 0; // from the side one was on
      t.x = x + Math.sin(from) * off;
      t.z = z + Math.cos(from) * off;
      me.system._hold(t);
      let top = high(x, z); // of all of it: the middle can be a court
      for (let i = 0; i < 48; i++) { const a = i * 0.785, d = half * 0.18 * (1 + Math.floor(i / 8)); top = Math.max(top, high(x + Math.sin(a) * d, z + Math.cos(a) * d)); }
      t.y = Math.max(high(t.x, t.z) + 12, top + 12 + half * 0.3);
      if (off) t.yaw = Math.atan2(x - t.x, -(z - t.z));
      t.pitch = off ? -Math.atan2(t.y - (top + high(t.x, t.z)) / 2, off) : -0.35;
      me.v.x = me.v.y = me.v.z = 0;
      gaze.stop();
      if (!me.flying) { me.flying = true; me.v.y = 0; mode(); }
      veil('Travelling');
    }
    const map = new phone.CityMap(head, bin.slice(head.picture[0], head.picture[0] + head.picture[1]), () => ({ x: t.x, z: t.z, yaw: t.yaw }), travel);

    const tours = new phone.Tours({ game, me, sky, tiles, things, high, sure: shared.uSure, mode: (dark) => { mode(); if (dark) veil('Going back'); } });

    // ---- compass ----
    const tape = $('tape');
    for (let i = 0; i < 3; i++) for (const p of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']) { const s = document.createElement('span'); s.textContent = p; if (p.length === 1) s.className = 'main'; tape.append(s); }

    // ---- as much detail as the device can draw smoothly ----
    const memory = navigator.deviceMemory || 6, MOST = memory >= 8 ? 2.4 : memory >= 4 ? 1.7 : 1.1;
    let ratio = Math.min(devicePixelRatio || 1, 1.75), limit = MOST, slow = 0, quick = 0, best = 0;
    tiles.detail = params.has('detail') ? parseFloat(params.get('detail')) : memory >= 8 ? 1 : 0.8;
    function resize() {
      renderer.setPixelRatio(ratio);
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.fov = camera.aspect < 1 ? 76 : 60;
      camera.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    resize();
    /** Called once a second with the frames of that second. */
    function judge(fps) {
      if (params.has('detail') || document.visibilityState !== 'visible' || map.open) return;
      best = Math.max(best, fps);
      slow = fps < 48 ? slow + 1 : 0;
      quick = fps > Math.max(56, best * 0.72) && !tiles.busy && !tiles.asked ? quick + 1 : 0;
      if (slow >= 3) {
        slow = 0;
        if (life.ease()) return; // fewer people first
        if (tiles.detail > 0.7) { limit = tiles.detail * 0.9; tiles.detail *= 0.8; } // and never that much again, or it would go up and down for ever
        else if (ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.82); resize(); }
      } else if (quick >= 3 && tiles.detail < limit) { quick = 0; tiles.detail = Math.min(limit, tiles.detail * 1.15); }
    }

    // ---- the frame ----
    let chosen = 0, veiled = 0;
    const foot = new THREE.Vector3(); // where one who comes down will stand
    /** Brings what is due round the camera. `most`: pieces put in at a time. */
    function supply(now, most) {
      if (now - chosen > 200) { chosen = now; tiles.choose(me.flying ? camera.position : foot.set(t.x, Math.min(t.y, high(t.x, t.z) + 2), t.z)); }
      tiles.settle(most);
      tiles.harden(t);
      shared.uBare.value = tiles.whole() * 0.97;
    }
    /** `dt`: s since the last picture. */
    function draw(dt) {
      camera.position.set(t.x, t.y + me.eye.eyeHeight, t.z);
      camera.rotation.set(t.pitch, -t.yaw, 0);
      if (camera.zoom !== me.eye.zoom) { camera.zoom = me.eye.zoom; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      things.update(dt);
      shadows.update(camera.position, casting, tiles.busy > 0 || tiles.ready.length > 0);
      renderer.render(scene, camera);
      const h = ((((t.yaw * 180) / Math.PI) % 360) + 360) % 360;
      tape.style.transform = 'translateX(' + (-(8 + h / 45) * 56 - 28).toFixed(1) + 'px)';
    }
    /** The hour, the weather and all that moves, `dt` s on. */
    function live(dt) {
      clock.advance(dt);
      Rome.textures.time.value = clock.t;
      sight.update(dt, me.world);
      sky.onFoot = !me.flying;
      sky.update(dt);
      light.update();
      life.update(dt, !!veiled);
    }
    /** Hides the view until there is something to see round the camera, or for a few seconds at the most. */
    function veil(words) {
      say(words, 0);
      veiled = performance.now() + 9000;
      chosen = 0;
      $('load').style.display = 'grid';
      $('load').style.opacity = 1;
      $('load').style.pointerEvents = '';
    }
    function unveil(now) {
      const near = tiles.share(130), wide = tiles.share(400);
      say($('say').textContent, 0.2 + 0.8 * Math.min(near, 0.3 + 0.7 * wide));
      if ((now < veiled || near < 0.5) && !(chosen && near === 1 && wide > 0.9)) return; // never into a place that is not there
      veiled = 0;
      if (!things.ready) things.load().catch((e) => console.warn(e.message)); // once the city stands
      $('load').style.opacity = 0;
      $('load').style.pointerEvents = 'none'; // it fades, and the thumbs may begin
      setTimeout(() => { if (!veiled) $('load').style.display = 'none'; }, 500);
    }

    let last = performance.now(), wait = 0, frames = 0, since = last;
    function frame(now) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      supply(now, veiled || tours.wait ? 6 : 1);
      const cut = tiles.failed > 2; // files that did not come, one after the other; it goes on asking for them
      if (cut === $('trouble').hidden) $('trouble').hidden = !cut;
      if (veiled) unveil(now);
      else if (tours.player) tours.frame(dt);
      else if (!map.open) { gaze.update(dt); me.update(dt); }
      if (!map.open) { live(dt); draw(dt); walls.update(dt); life.read(dt); panels.tick(); tours.late(); }
      wait -= dt;
      if (wait <= 0 && now > tapped && !map.open && !tours.player) {
        wait = 0.12;
        const n = look(0, 0, HOUSE);
        if (n) { lost = 0; panels.name(n); } else if (++lost > 12) panels.name(0); // time to reach for its button
      }
      frames++;
      if (now - since > 1000) {
        const fps = (frames * 1000) / (now - since);
        $('stats').textContent = Math.round(fps) + ' fps, detail ' + Math.round(tiles.detail * 100) + '%';
        if (!veiled) judge(fps);
        frames = 0;
        since = now;
      }
      if (!window.still) requestAnimationFrame(frame);
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('load').style.display = 'grid'; $('load').style.opacity = 1; say('The device ran out of graphics memory. Reload the page to try again.'); window.still = true; });

    phone.page = { tours, game, things, me, t, tiles, camera, renderer, draw, supply, look, live, life, sky, panels, walls, map, travel, shadows, thumbs, gaze, judge, high, veiled: () => veiled, frame };
    camera.position.set(t.x, t.y, t.z);
    veil('Raising the city');
    veiled += 20000;
    requestAnimationFrame(frame);
  }

  start().catch((err) => { console.error(err); say('It did not start: ' + (err && err.message ? err.message : err)); });
})(window.Rome);
