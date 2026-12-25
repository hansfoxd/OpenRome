/**
 * Crowd: the people of the street. Thousands of them, drawn in three tiers by distance
 * from the camera, in three draw calls whatever the number:
 *
 *   near  0 to `near.radius` m   a 3D figure of 23 blocks, instanced, lit and shadowed like the city. Legs, arms and
 *                                skirts move in the vertex shader. One geometry; which clothes the blocks are shaped
 *                                into comes from the tables of render/garments.js, and stripes, hems and folds are
 *                                drawn by the fragment shader. What each person has on is per-instance data.
 *   mid   to `mid.radius` m      a flat figure (billboard) drawn from an atlas that this file bakes from the 3D
 *                                figure at load: 8 facings x 4 walk frames x the outfits of Rome.wardrobe.FLAT. No art files.
 *   far   to `far.radius` m      a coloured speck (a point).
 *
 * A person is a row of numbers on rails: a segment from A to B starting at time t0 and lasting `dur` seconds.
 * The vertex shader works out where they are from `Rome.textures.time`, so the CPU does nothing per person per
 * frame. When a person arrives, `person.next(t)` (world/crowdgen.js) gives the next segment, from a small
 * event heap (a hundred or so a second for thousands of people). Every 0.25 s the people are sorted into the
 * tiers again, with a little hysteresis.
 *
 * Rows (4 floats each, the same in the pool and in every tier's buffers):
 *   seg1  ax ay az t0        seg2  bx by bz dur      (dur 0: standing at A, facing towards B)
 *   look  tunic cloak skin scale     (tunic and cloak index WOOL; skin is an index of SKIN + 3 * an index of HAIR)
 *   misc  phase load toga role      (phase: 32 pi more for each step of Crowd.gesture; load: 1 their hands are full, 2 a lantern in the hand, 3 a torch; toga: 1 a toga, below 0
 *                                   under a roof, so with less of the sky's light and with the lamps' instead; -2 beside a torch)
 *   dress garment head hand trim    (what they wear and carry: world/wardrobe.js)
 *   A person has `dress` or leaves it to `Rome.wardrobe.dressOf`, which takes it from the role: 0 plain, 1 long tunic,
 *   2 soldier, 3 officer, 4 standard bearer, 5 in a towel, 6 the same seated, 7 the same lying on their back, 8 dressed
 *   and seated, 9 swinging a hoe, 10 bent to the ground, 11 dressed and asleep on their back. In a towel one is bare but for a cloth round the hips whatever
 *   their dress; a cloak colour of 0 or more then means a band round the breast as well (women).
 *   The flat figures and the specks know no poses but the two of field work (world/farmwork.js), which hold while one stands:
 *   whoever sits is only drawn near (world/bathers.js). One who sleeps is left out beyond the near tier.
 *
 * By night the streets empty: each person of the streets has a `rank` from 0 to 1 and is out while it is under the
 * hour's share (`settings.out`); soldiers have none and always are. Nobody vanishes in sight: a person near by goes
 * in or comes out only while the camera looks another way. About half of those out after dark carry a lantern, a lit
 * box in the hand with a halo and a pool of light on the ground (one more draw call, none by day); a slave who lights his master
 * home, a torch. Whoever went into a building is `hidden` until they come out (`hide` of their next stretch).
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette, garments = Rome.garments;

  const settings = {
    /** People alive at once. */
    cap: 7000,
    /** Metres from the camera (straight line) to which each tier is used, and how many people it can hold. */
    near: { radius: 55, cap: 800 },
    mid: { radius: 190, cap: 3500 },
    far: { radius: 460, cap: 7000 },
    /** Near the ground, buildings hide most of the view and nothing is seen from far, so people are drawn further out:
     *  every distance is multiplied by `boost` at eye level, fading back to 1 between the two heights (m above ground). */
    low: { boost: 1.8, from: 4, to: 90 },
    /** A person changes tier only this much (m) past the edge. */
    hysteresis: 6,
    /** Personal space (m) in the near tier, and the most anyone is pushed aside (m). */
    space: 0.72,
    maxShove: 1.1,
    /** The pace (m/s) at which they step aside and back. */
    stride: 2.4,
    /** Standing aside for a cart: metres kept from its wheels, and how far in front of its animals and behind its tail it is done; for a fast rider so many seconds before he is there. */
    carts: { room: 0.35, ahead: 4, behind: 1.5, notice: 2.2 },
    /** Seconds between sorting people into tiers. */
    repack: 0.25,
    /** The share of the people of the streets who are out, by the hour: [hour, share], straight lines between. */
    out: [[0, 0.07], [4, 0.07], [5, 0.25], [6, 0.7], [7, 1], [17.5, 1], [19, 0.75], [20, 0.5], [21, 0.3], [22, 0.15], [23, 0.09], [24, 0.07]],
    /** Lanterns drawn at once, and how far their light is seen (m). */
    lanterns: { cap: 400, range: 420 },
    /** Most waypoint events handled in one frame. */
    eventsPerFrame: 120,
    /** Brightness of the flat figures, which are not lit by the sun and sky as the 3D ones are. */
    spriteLight: [0.92, 0.9, 0.86],
  };

  const colours = (keys) => keys.map((k) => P[k]);
  const SKIN = colours(garments.SKIN), HAIR = colours(garments.HAIR), WOOL = colours(garments.WOOL);

  // ---- shader code, shared by the tiers --------------------------------------------------------------------
  const M = garments.MARKS, ROW = garments.SLOTS.garment, HEADS = ROW + garments.SLOTS.head;
  const GLSL_COLOUR = `
    uniform vec3 uSkin[${SKIN.length}];
    uniform vec3 uWool[${WOOL.length}];
    uniform vec3 uHair[${HAIR.length}];
    uniform vec3 uFixed[${garments.FIXED.length}];
    /** The colour of class \`cls\` (render/garments.js COLOURS). No two pieces of wool took the dye alike: \`phase\` lightens or darkens it. */
    vec3 npcColour(float cls, vec4 look, vec4 dress, float phase) {
      if (cls < 0.5) return uSkin[int(mod(look.z + 0.5, 3.0))];
      if (cls < 1.5) return uHair[int((look.z + 0.5) / 3.0)];
      if (cls > 4.5) return uFixed[int(cls - 4.5)];
      float w = cls < 2.5 ? look.x : cls < 3.5 ? max(look.y, 0.0) : mod(dress.w, 16.0);
      return uWool[int(w + 0.5)] * (0.88 + 0.2 * fract(phase * 5.7 + cls * 0.37));
    }`;

  /**
   * What is drawn on the cloth. \`q\`: metres from the middle of the block across, up from its foot, and front to back, and down from
   * its top; \`k\`: colour class, mark, depth of the folds, and 1 on the front or the back of the figure. x: how much of the trim's
   * colour is seen here, y: light.
   */
  const GLSL_MARK = `
    float npcLine(float d, float w, float s) { return 1.0 - smoothstep(w - s, w + s, abs(d)); }
    vec2 npcMark(vec4 q, vec4 k, float phase) {
      float m = k.y, trim = 0.0, light = 1.0, across = k.w > 0.5 ? q.x : q.z;
      float s = max(fwidth(q.x) + fwidth(q.z), 0.002), t = max(fwidth(q.y), 0.002);
      if (k.z > 0.0) { // folds: they fall straight, a little aslant, and are lost in the distance
        float f = across * 62.0 + q.y * 5.0 + phase * 3.0;
        float deep = 0.5 + 0.35 * sin(f) + 0.15 * sin(f * 1.73 + 1.0);
        light = 1.0 - 0.42 * k.z * (1.0 - deep) * (1.0 - smoothstep(0.6, 2.4, fwidth(f)));
      }
      if (m < 0.5) return vec2(0.0, light);
      if ((m < 1.5 || abs(m - ${M.both}.0) < 0.5) && k.w > 0.5) trim = npcLine(abs(q.x) - 0.095, 0.013, s);
      if (abs(m - ${M.broad}.0) < 0.5 && k.w > 0.5) trim = npcLine(abs(q.x) - 0.07, 0.032, s);
      if (abs(m - ${M.hem}.0) < 0.5 || abs(m - ${M.both}.0) < 0.5) trim = max(trim, npcLine(q.y - 0.045, 0.016, t));
      if (abs(m - ${M.border}.0) < 0.5) trim = 1.0 - smoothstep(0.045 - t, 0.045 + t, q.y);
      if (abs(m - ${M.patched}.0) < 0.5) {
        vec2 c = floor(vec2(across, q.y) / vec2(0.13, 0.15) + phase * 3.1);
        trim = step(0.86, fract(sin(dot(c, vec2(12.99, 78.23)) + phase) * 437.5)) * 0.8;
      }
      if (abs(m - ${M.checked}.0) < 0.5) {
        vec2 c = abs(fract(vec2(across, q.y) / 0.13) - 0.5) * 0.13;
        trim = 0.75 * max(npcLine(c.x, 0.014, s), npcLine(c.y, 0.014, t)) * (1.0 - smoothstep(0.02, 0.05, max(s, t)));
      }
      if (abs(m - ${M.banded}.0) < 0.5) trim = npcLine(abs(q.y - 0.12) - 0.035, 0.014, t);
      if (abs(m - ${M.band}.0) < 0.5) trim = max(k.w > 0.5 ? npcLine(q.x, 0.035, s) : 0.0, npcLine(q.y - 0.03, 0.03, t) * step(0.4, q.y + q.w));
      if (abs(m - ${M.plates}.0) < 0.5) light *= 1.0 - 0.5 * npcLine(fract(q.y / 0.062) * 0.062 - 0.031, 0.007, t);
      if (abs(m - ${M.scales}.0) < 0.5) light *= 0.82 + 0.18 * sin(across * 260.0) * sin(q.y * 260.0) * (1.0 - smoothstep(0.003, 0.012, max(s, t)));
      if (abs(m - ${M.straps}.0) < 0.5) light *= 1.0 - 0.6 * npcLine(fract(across / 0.055) * 0.055 - 0.0275, 0.007, s);
      return vec2(trim, light);
    }`;

  const GLSL_STATE = `
    uniform float uTime;
    struct NpcState { vec3 pos; vec2 fwd; float moving; float gait; float run; };
    NpcState npcState(vec4 s1, vec4 s2, vec4 misc) {
      NpcState s;
      float dur = s2.w;
      float u = dur > 0.0 ? clamp((uTime - s1.w) / dur, 0.0, 1.0) : 0.0;
      s.pos = mix(s1.xyz, s2.xyz, u);
      vec2 d = s2.xz - s1.xz;
      float l = length(d);
      s.fwd = l > 1e-4 ? d / l : vec2(0.0, 1.0);
      s.moving = (dur > 0.0 && u < 1.0) ? 1.0 : 0.0;
      s.run = dur > 0.0 ? smoothstep(1.9, 2.4, l / dur) * s.moving : 0.0; // whoever is that fast (m/s) runs
      s.gait = (uTime - s1.w) * (6.0 + 4.5 * s.run) + misc.x;
      return s;
    }
    vec3 npcWorld(vec3 p, NpcState s, float scale) {
      p *= scale;
      return s.pos + vec3(p.x * s.fwd.y + p.z * s.fwd.x, p.y, -p.x * s.fwd.x + p.z * s.fwd.y);
    }`;

  const TORCH = Rome.schema.CLOTHES.HANDS.indexOf('torch');
  const BEAT = '0.45'; // strokes of field work, against the gait
  const SAYS = 32 * Math.PI; // added to the phase of one who speaks (Crowd.gesture): whole turns, so the gait stays as it was
  const GLSL_SHAPE = `
    uniform highp sampler2D uShapes; // render/garments.js: a row for each garment, head and thing carried
    struct NpcPoint { vec3 p; vec3 n; vec4 q; vec4 k; }; // place, normal, and q and k of npcMark
    vec4 npcCell(int x, int y) { return texelFetch(uShapes, ivec2(x, y), 0); }
    vec3 npcTurn(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c + v.z * s, v.z * c - v.y * s); } // hanging things swing forward
    /** Corner \`u\` of the unit block \`slot\`, with normal \`n\`, on somebody in \`dress\` who does what the state and the role say. */
    NpcPoint npcFigure(vec3 u, vec3 n, float slot, NpcState s, vec4 misc, vec4 dress) {
      NpcPoint o;
      int hand = ${garments.FIRST.hand} + int((misc.y > 2.5 ? ${TORCH}.0 : misc.y > 1.5 ? 1.0 : dress.z) + 0.5), body = int(dress.x + 0.5); // 1.5: the lantern is lit
      int i = int(slot + 0.5), y = body;
      if (i >= ${HEADS}) { i -= ${HEADS}; y = hand; }
      else if (i >= ${ROW}) { i -= ${ROW}; y = ${garments.FIRST.head} + int(dress.y + 0.5); }
      vec4 a = npcCell(i * 4, y);
      float high = a.w - a.y;
      if (high <= 0.0) { o.p = vec3(0.0); o.n = n; o.q = vec4(0.0); o.k = vec4(0.0); return o; } // nothing in this place
      vec4 b = npcCell(i * 4 + 1, y), c = npcCell(i * 4 + 2, y), d = npcCell(i * 4 + 3, y);
      vec4 mine = npcCell(${ROW * 4}, body), holds = npcCell(${ROW * 4}, hand);
      vec2 size = mix(b.xy, b.zw, u.y);
      float sw = sin(s.gait) * s.moving * (1.0 + 0.5 * s.run), role = misc.w, move = c.w;
      vec3 p = vec3(a.x + c.x * u.y + u.x * size.x, mix(a.y, a.w, u.y), a.z + c.y * u.y + u.z * size.y);
      if (abs(n.y) < 0.5) { // the slope of the sides
        vec2 side = normalize(n.xz / max(0.5 * (b.xy + b.zw), vec2(0.01)));
        n = normalize(vec3(side.x, dot(abs(side), b.xy - b.zw) * 0.5 / high, side.y));
      }
      // the decoration: the person's own, or that of the garment
      float deco = floor(mod(dress.w, 256.0) / 16.0), m = d.x;
      if (m > 22.5) m = abs(deco - 2.0) < 0.5 ? ${M.border}.0 : 0.0;
      else if (m > 21.5) m = abs(deco - 3.0) < 1.5 && deco > 2.5 ? ${M.hem}.0 : 0.0;
      else if (m > 20.5) m = deco > 3.5 && deco < 4.5 ? ${M.stripes}.0 : abs(deco - 3.0) < 0.5 || deco > 6.5 ? 0.0 : deco;
      else if (m > 19.5) m = deco;
      o.q = vec4(u.x * size.x, u.y * high, u.z * size.y, (1.0 - u.y) * high);
      o.k = vec4(c.z, m, d.y, abs(n.z) > abs(n.x) ? 1.0 : 0.0);

      bool legL = abs(move - 1.0) < 0.5, legR = abs(move - 2.0) < 0.5;
      float idle = sin(uTime * 1.3 + misc.x) * 0.06 * (1.0 - s.moving);
      // one who stands and speaks (Crowd.gesture): 1 in talk, 2 with heated words; not for those who lie or work the field
      float says = s.moving < 0.5 && role < 8.5 && abs(role - 7.0) > 0.5 ? floor(misc.x / 100.0) : 0.0;
      // field work: the body leans from the hips; the hoe goes up and comes down, or both hands are at the ground
      bool field = role > 8.5 && role < 10.5, digs = field && role < 9.5, bent = field && s.moving < 0.5;
      float beat = s.gait * ${BEAT}, down = smoothstep(-0.3, 0.9, sin(beat)), lean = digs ? mix(0.25, 0.75, down) : 1.25 + 0.06 * sin(beat * 2.0);
      if (legL || legR) {
        float t = (legL ? 1.0 : -1.0) * sw * mine.z;
        vec3 hip = vec3(0.0, 0.62, 0.0);
        p = hip + npcTurn(p - hip, t);
        n = npcTurn(n, t);
      } else if (move > 2.5 && move < 4.5 || move > 6.5) {
        bool left = move < 3.5 || abs(move - 7.0) < 0.5;
        float held = left ? (holds.x < 50.0 ? holds.x : mine.x) : (holds.y < 50.0 ? holds.y : mine.y);
        float t = held < 50.0 ? held + sw * 0.04 : (left ? -1.0 : 1.0) * sw * 0.5 + idle;
        // the free right hand goes with the words, both hands with heated ones
        if (says > 0.5 && held >= 50.0 && (!left || says > 1.5)) t = 0.55 + 0.25 * says + (0.3 + 0.1 * says) * sin(uTime * (1.7 + says) + misc.x + (left ? 2.0 : 0.0));
        if (bent) t = lean + (digs ? mix(1.75, 0.2, down) : 0.1 + 0.28 * sin(beat + (left ? 0.0 : 2.0)));
        vec3 joint = vec3(0.0, 1.38, 0.0);
        if (move < 4.5) { p = joint + npcTurn(p - joint, t); n = npcTurn(n, t); }
        else p += npcTurn(vec3(0.0, -0.56, 0.0), t) + vec3(0.0, 0.56, 0.0); // in the hand: it goes along, upright
      } else if (move > 4.5 && move < 5.5) { // a skirt opens with the stride and swings
        p.z += (u.z * abs(sw) * 0.3 * mine.z + sw * 0.03) * (1.0 - u.y);
        p.x += cos(s.gait) * s.moving * 0.02 * (1.0 - u.y);
      } else if (move > 5.5 && move < 6.5) { // a cloak trails
        p.z -= s.moving * (0.05 + 0.03 * sin(s.gait * 2.0)) * (1.0 - u.y);
        p.x += sw * 0.03 * (1.0 - u.y);
      }
      p.y += abs(sw) * (0.02 + 0.03 * s.run);
      p.z += s.run * 0.16 * max(p.y - 0.6, 0.0); // a runner leans into it
      if (bent && !legL && !legR && (move < 4.5 || move > 5.5)) {
        vec3 hip = vec3(0.0, 0.93, 0.0);
        p = hip + npcTurn(p - hip, -lean);
        n = npcTurn(n, -lean);
      }
      if (role > 5.5 && !field) {
        if (role > 6.5 && role < 7.5 || role > 10.5) { p = vec3(p.x, p.z + 0.13, 0.85 - p.y); n = vec3(n.x, n.z, -n.y); } // flat on the back, the head behind
        // seated: the skirt is the lap, the legs are shins before it, the rest comes down by the length of a thigh
        else if (move > 4.5 && move < 5.5) p = vec3(p.x, mix(0.485, a.w - 0.36, u.y), mix(0.16 + u.z * 0.6, p.z, u.y));
        else if (legL || legR) p = vec3(p.x, p.y * 0.74, p.z + 0.36);
        else p.y = i < ${ROW} && y == body ? max(p.y - 0.37, 0.46) : p.y - 0.37;
      }
      o.p = p; o.n = n;
      return o;
    }`;

  const INSTANCE_ATTRS = 'attribute vec4 aSeg1; attribute vec4 aSeg2; attribute vec4 aLook; attribute vec4 aMisc; attribute vec4 aDress;';
  const ROWS = ['aSeg1', 'aSeg2', 'aLook', 'aMisc', 'aDress'];

  function colourUniforms() {
    const v = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
    return {
      uTime: Rome.textures.time,
      uBlend: { value: 0 }, // 0 to 1 over a repack: from last shove to the new one (see Crowd.repack)
      uShapes: { value: garments.table() },
      uSkin: { value: SKIN.map(v) },
      uWool: { value: WOOL.map(v) },
      uHair: { value: HAIR.map(v) },
      uFixed: { value: colours(garments.FIXED).map(v) },
      uLantern: { value: v(P.lampGlow) },
    };
  }

  // The atlas of flat figures: a cell for each of 8 facings, 4 frames of the walk and every outfit, two outfits side by side.
  // A cell shows SPAN m across and twice that in height, so that there is room for a jar on the head.
  const SPAN = 1.14, CELL = [40, 80], FLAT = Rome.wardrobe.FLAT, BANDS = Math.ceil(FLAT.length / 2);

  // ---- the tiers -------------------------------------------------------------------------------------------
  const BILLBOARD_VERTEX = `
    ${INSTANCE_ATTRS}
    varying vec2 vUv;
    flat varying vec4 vLook; flat varying vec4 vDress; flat varying float vPhase;
    ${GLSL_STATE}
    #include <fog_pars_vertex>
    void main() {
      NpcState s = npcState(aSeg1, aSeg2, aMisc);
      vec2 t = cameraPosition.xz - s.pos.xz;
      float tl = length(t);
      t = tl > 1e-3 ? t / tl : vec2(0.0, 1.0);
      vec3 right = vec3(t.y, 0.0, -t.x);
      vec3 p = s.pos + (right * position.x + vec3(0.0, position.y * 2.0, 0.0)) * aLook.w * ${SPAN};
      float rel = atan(t.x, t.y) - atan(s.fwd.x, s.fwd.y);
      float k = mod(floor(rel / 6.2831853 * 8.0 + 0.5), 8.0);
      float flat_ = floor(aDress.w / 256.0);
      bool field = aMisc.w > 8.5;
      if (field && s.moving > 0.5) flat_ = floor(aDress.x + 0.5); // on the way to the next place one walks like anybody
      float frame = s.moving > 0.5 || field ? mod(floor(mod(s.gait * (s.moving > 0.5 ? 1.0 : ${BEAT}), 6.2831853) / 1.5707963 + 0.5), 4.0) : 0.0;
      vUv = vec2((mod(flat_, 2.0) * 8.0 + k + position.x + 0.5) / 16.0, (floor(flat_ / 2.0) * 4.0 + frame + position.y) / ${BANDS * 4}.0);
      vDress = vec4(aDress.xyz, mod(aDress.w, 16.0));
      vPhase = aMisc.x;
      vLook = aLook;
      vec3 transformed = p;
      vec4 mvPosition = viewMatrix * vec4(p, 1.0);
      #include <fog_vertex>
      gl_Position = projectionMatrix * mvPosition;
    }`;

  const BILLBOARD_FRAGMENT = `
    uniform sampler2D uAtlas;
    uniform vec3 uLight;
    varying vec2 vUv;
    flat varying vec4 vLook; flat varying vec4 vDress; flat varying float vPhase;
    ${GLSL_COLOUR}
    #include <fog_pars_fragment>
    void main() {
      vec4 t = texture2D(uAtlas, vUv);
      if (t.r < 0.01) discard;
      float cls = floor(t.r * 32.0) - 1.0;
      gl_FragColor = vec4(npcColour(cls, vLook, vDress, vPhase) * t.g * uLight * uSkyLight, 1.0); // uSkyLight: the light of the hour (render/sky.js)
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  const SPECK_VERTEX = `
    ${INSTANCE_ATTRS}
    uniform float uScale;
    uniform highp sampler2D uShapes;
    varying vec3 vCol;
    ${GLSL_COLOUR}
    ${GLSL_STATE}
    #include <fog_pars_vertex>
    void main() {
      NpcState s = npcState(aSeg1, aSeg2, aMisc);
      vec3 p = s.pos + vec3(0.0, 0.9 * aLook.w, 0.0);
      vec3 transformed = p;
      vec4 mvPosition = viewMatrix * vec4(p, 1.0);
      #include <fog_vertex>
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = clamp(0.8 * aLook.w * uScale / max(-mvPosition.z, 0.3), 1.5, 5.0);
      vCol = npcColour(texelFetch(uShapes, ivec2(${ROW * 4}, int(aDress.x + 0.5)), 0).w, aLook, aDress, aMisc.x);
    }`;

  const SPECK_FRAGMENT = `
    varying vec3 vCol;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(vCol * 0.9 * uSkyLight, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  // A lantern's light: an instanced pair of quads, one a halo turned to the camera, one flat on the ground at the feet.
  const GLOW_VERTEX = `
    attribute vec4 aShove;
    ${INSTANCE_ATTRS}
    uniform float uBlend; uniform float uLamp; uniform float uLanternFar;
    varying vec2 vAt; varying float vLit;
    ${GLSL_STATE}
    void main() {
      NpcState s = npcState(aSeg1, aSeg2, aMisc);
      vec2 shove = mix(aShove.xy, aShove.zw, uBlend);
      vAt = position.xy;
      vec3 p;
      bool torch = aMisc.y > 2.5;
      if (position.z > 0.5) p = s.pos + vec3(position.x, 0.0, position.y) * (torch ? 4.2 : 2.8) + vec3(0.0, 0.07, 0.0);
      else {
        p = npcWorld(torch ? vec3(0.27, 1.8, 0.42) : vec3(0.27, 0.72, 0.2), s, aLook.w);
        vec3 to = normalize(cameraPosition - p), right = normalize(vec3(to.z, 0.0, -to.x));
        p += to * 0.12 + (right * position.x + cross(to, right) * position.y) * (torch ? 0.62 : 0.75);
      }
      p.xz += shove;
      float flick = 0.85 + 0.15 * sin(uTime * 7.0 + aMisc.x * 9.0) * sin(uTime * 2.9 + aMisc.x * 5.0);
      vLit = uLamp * flick * (position.z > 0.5 ? 0.42 : 0.8) * (1.0 - smoothstep(0.6, 1.0, distance(p, cameraPosition) / uLanternFar));
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const GLOW_FRAGMENT = `
    uniform vec3 uLanternGlow;
    varying vec2 vAt; varying float vLit;
    void main() {
      float r = 1.0 - min(1.0, length(vAt));
      gl_FragColor = vec4(uLanternGlow * (1.2 + 3.0 * r * r), vLit * r * r); // mixed in, not added: added light goes white on moonlit paving
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  /** The share of the street's people out at `hour` (settings.out). */
  function outAt(hour) {
    const T = settings.out;
    let i = 1;
    while (i < T.length - 1 && T[i][0] < hour) i++;
    const [h0, a] = T[i - 1], [h1, b] = T[i];
    return a + (b - a) * Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
  }

  // The flat figures are drawn a band of two outfits at a time into a picture with depth, and from there into the atlas, which has none.
  const BAKE_VERTEX = `
    attribute float aSlot;
    attribute vec3 aCell; // facing, frame, the left or the right outfit
    uniform vec4 uDressB[2]; uniform vec2 uRoleB;
    varying vec4 vQ; flat varying vec4 vK; varying float vShade; varying vec2 vIn;
    ${GLSL_STATE}
    ${GLSL_SHAPE}
    void main() {
      NpcState s;
      s.pos = vec3(0.0); s.fwd = vec2(0.0, 1.0); s.moving = 1.0; s.run = 0.0; s.gait = aCell.y * 1.5707963;
      float role = aCell.z < 0.5 ? uRoleB.x : uRoleB.y;
      if (role > 8.5) { s.moving = 0.0; s.gait /= ${BEAT}; }
      NpcPoint o = npcFigure(position, normal, aSlot, s, vec4(0.0, 0.0, 0.0, role), uDressB[int(aCell.z + 0.5)]);
      vQ = o.q; vK = o.k;
      vShade = 0.55 + 0.45 * max(dot(o.n, normalize(vec3(-0.35, 0.8, 0.5))), 0.0);
      float a = aCell.x * 0.78539816;
      vIn = vec2(dot(o.p, vec3(cos(a), 0.0, -sin(a))) / ${SPAN} + 0.5, o.p.y * 0.5 / ${SPAN});
      gl_Position = vec4((aCell.z * 8.0 + aCell.x + vIn.x) / 8.0 - 1.0, (aCell.y + vIn.y) / 2.0 - 1.0, -dot(o.p, vec3(sin(a), 0.0, cos(a))) / 3.0, 1.0);
    }`;
  const BAKE_FRAGMENT = `
    varying vec4 vQ; flat varying vec4 vK; varying float vShade; varying vec2 vIn;
    ${GLSL_MARK}
    void main() {
      vec2 mark = npcMark(vQ, vec4(vK.xy, 0.0, vK.w), 0.0);
      if (vIn.x < 0.0 || vIn.x > 1.0 || vIn.y < 0.0 || vIn.y > 1.0) discard; // out of its cell
      gl_FragColor = vec4(((mark.x > 0.5 ? 4.0 : vK.x) + 1.5) / 32.0, vShade * mark.y, 0.0, 1.0);
    }`;
  const COPY_VERTEX = 'uniform vec2 uBand; varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.x * 2.0 - 1.0, (uBand.x + position.y) * uBand.y * 2.0 - 1.0, 0.0, 1.0); }';
  const COPY_FRAGMENT = 'uniform sampler2D uFrom; varying vec2 vUv; void main() { gl_FragColor = texture2D(uFrom, vUv); }';

  class Heap {
    constructor() { this.t = []; this.s = []; this.g = []; }
    get size() { return this.t.length; }
    peek() { return this.t[0]; }
    push(t, s, g) {
      const T = this.t, S = this.s, G = this.g;
      let i = T.length;
      T.push(t); S.push(s); G.push(g);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (T[p] <= t) break;
        T[i] = T[p]; S[i] = S[p]; G[i] = G[p]; i = p;
      }
      T[i] = t; S[i] = s; G[i] = g;
    }
    /** Removes the earliest and returns [t, slot, gen]. */
    pop() {
      const T = this.t, S = this.s, G = this.g;
      const out = [T[0], S[0], G[0]];
      const t = T.pop(), s = S.pop(), g = G.pop();
      const n = T.length;
      if (n) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && T[c + 1] < T[c]) c++;
          if (T[c] >= t) break;
          T[i] = T[c]; S[i] = S[c]; G[i] = G[c]; i = c;
        }
        T[i] = t; S[i] = s; G[i] = g;
      }
      return out;
    }
  }

  class Crowd {
    constructor() {
      const cap = settings.cap;
      this.seg1 = new Float32Array(cap * 4);
      this.seg2 = new Float32Array(cap * 4);
      this.look = new Float32Array(cap * 4);
      this.misc = new Float32Array(cap * 4);
      this.dress = new Float32Array(cap * 4);
      this.alive = new Uint8Array(cap);
      this.gen = new Uint32Array(cap);
      this.tier = new Uint8Array(cap).fill(3);
      this.people = new Array(cap).fill(null);
      this.free = [];
      this.high = 0; // slots 0..high-1 have been used
      this.count = 0;
      this.byChunk = new Map(); // chunk key -> slots
      this.heap = new Heap();
      this._since = 1e9;
      this._baked = false;
      this._v = new THREE.Vector2();
      this.stats = { near: 0, mid: 0, far: 0 };
      this.rank = new Float32Array(cap); // 0 to 1, against settings.out; below 0: out at every hour
      this.lantern = new Uint8Array(cap);
      this.indoors = new Uint8Array(cap);
      this.hidden = new Uint8Array(cap); // 1: in a building that has no room for them to be seen in
      this._hour = null; // the hour of the last repack
      this._ahead = new THREE.Vector3();
      this.shoveNew = new Float32Array(cap * 2); // per slot: where the last repack pushed the person (m, x z)
      this._repackAt = 0;
      this.side = new Int8Array(cap); // per slot: the side of a cart they stand aside on, or 0
      this._way = [0, 0];

      const u = colourUniforms();
      this.uniforms = u;
      this._buildNear(u);
      this._buildMid(u);
      this._buildFar(u);
      this._buildGlow(u);
      this.group = new THREE.Group();
      this.group.userData.noFarShadow = true;
      this.group.add(this.near.mesh, this.mid.mesh, this.far.mesh, this.glow.mesh);
    }

    // -- the three drawn objects --
    _buildNear(u) {
      const f = garments.figure();
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(f.nrm, 3));
      g.setAttribute('aSlot', new THREE.BufferAttribute(f.slot, 1));
      g.setIndex(new THREE.BufferAttribute(f.index, 1));
      const attrs = this._attrs(g, settings.near.cap);
      // aShove: how far each person is pushed aside by others (old x z, new x z), blended by uBlend
      const shove = new THREE.InstancedBufferAttribute(new Float32Array(settings.near.cap * 4), 4);
      shove.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aShove', shove);
      attrs.aShove = shove;
      g.instanceCount = 0;
      const common = `#include <common>\nattribute float aSlot;\nattribute vec4 aShove;\nuniform float uBlend;\n${INSTANCE_ATTRS}\n${GLSL_STATE}\n${GLSL_SHAPE}`;
      const place = `
        NpcState npc = npcState(aSeg1, aSeg2, aMisc);
        NpcPoint npcAt = npcFigure(position, normal, aSlot, npc, aMisc, aDress);`;
      const put = `
        vec2 npcShove = mix(aShove.xy, aShove.zw, uBlend);
        vec3 transformed = npcWorld(npcAt.p, npc, aLook.w) + vec3(npcShove.x, 0.0, npcShove.y);`;
      const varyings = 'varying vec4 vQ; flat varying vec4 vK; flat varying vec3 vCloth; flat varying vec3 vTrim; flat varying float vPhase; flat varying float vRoof;';
      const material = new THREE.MeshLambertMaterial();
      material.customProgramCacheKey = () => 'rome-npc-near';
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `${common}\n${varyings}\n${GLSL_COLOUR}`)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            ${place}
            objectNormal = vec3(npcAt.n.x * npc.fwd.y + npcAt.n.z * npc.fwd.x, npcAt.n.y, -npcAt.n.x * npc.fwd.x + npcAt.n.z * npc.fwd.y);`)
          .replace('#include <begin_vertex>', `${put}
            vQ = npcAt.q; vK = npcAt.k; vPhase = aMisc.x;
            vCloth = npcColour(npcAt.k.x, aLook, aDress, aMisc.x); vTrim = npcColour(4.0, aLook, aDress, aMisc.x);
            vRoof = aMisc.z < -1.5 ? 3.0 : aMisc.z < -0.5 ? 1.0 : 0.0;`);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\n${varyings}\nuniform vec3 uLantern;\n${GLSL_MARK}`)
          .replace('#include <color_fragment>', `vec2 npcSeen = npcMark(vQ, vK, vPhase);
            diffuseColor.rgb *= mix(vCloth, vTrim, npcSeen.x) * npcSeen.y;`)
          .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= 1.0 - 0.2 * min(1.0, vRoof);')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * ((abs(vK.x - ${garments.COLOURS.indexOf('lamp')}.0) < 0.5 ? 5.0 : 0.0) + vRoof * uLantern * (0.05 + 0.22 * uNight));`);
      };
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.customProgramCacheKey = () => 'rome-npc-depth';
      depth.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', common)
          .replace('#include <begin_vertex>', place + put);
      };
      const mesh = new THREE.Mesh(g, material);
      mesh.customDepthMaterial = depth;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = true;
      this.near = { mesh, geometry: g, attrs, cap: settings.near.cap, n: 0 };
    }

    _attrs(g, cap) {
      const out = {};
      // the specks are plain points: with instanced rows every one of them read row 0, and they fell on one spot
      const Attribute = g.isInstancedBufferGeometry ? THREE.InstancedBufferAttribute : THREE.BufferAttribute;
      for (const name of ROWS) {
        const a = new Attribute(new Float32Array(cap * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        out[name] = a;
      }
      return out;
    }

    _buildMid(u) {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const attrs = this._attrs(g, settings.mid.cap);
      g.instanceCount = 0;
      // red: the class of the colour, green: the light on it
      const atlas = new THREE.WebGLRenderTarget(CELL[0] * 16, CELL[1] * 4 * BANDS, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGFormat, depthBuffer: false });
      atlas.texture.generateMipmaps = false;
      this.atlas = atlas;
      const L = settings.spriteLight;
      const material = new THREE.ShaderMaterial({
        vertexShader: BILLBOARD_VERTEX,
        fragmentShader: BILLBOARD_FRAGMENT,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          uLight: { value: new THREE.Vector3(L[0], L[1], L[2]) },
        }]),
        side: THREE.DoubleSide,
        fog: true,
      });
      Object.assign(material.uniforms, u, { uAtlas: { value: atlas.texture } }); // not through merge(), which drops the picture of a render target
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = false;
      this.mid = { mesh, geometry: g, attrs, cap: settings.mid.cap, n: 0, material };
    }

    _buildFar(u) {
      const cap = settings.far.cap;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      const attrs = this._attrs(g, cap);
      g.setDrawRange(0, 0);
      const material = new THREE.ShaderMaterial({
        vertexShader: SPECK_VERTEX,
        fragmentShader: SPECK_FRAGMENT,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 800 } }]),
        fog: true,
      });
      Object.assign(material.uniforms, u);
      const mesh = new THREE.Points(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = false;
      this.far = { mesh, geometry: g, attrs, cap, n: 0, material };
    }

    _buildGlow(u) {
      const g = new THREE.InstancedBufferGeometry();
      const quad = (z) => [-1, -1, z, 1, -1, z, 1, 1, z, -1, 1, z];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quad(0).concat(quad(1))), 3)); // z 1: the one on the ground
      g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
      const cap = settings.lanterns.cap, attrs = this._attrs(g, cap);
      const shove = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      shove.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aShove', shove);
      attrs.aShove = shove;
      g.instanceCount = 0;
      const c = new THREE.Color(P.lampGlow);
      const material = new THREE.ShaderMaterial({
        vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, side: THREE.DoubleSide,
        uniforms: { uTime: u.uTime, uBlend: u.uBlend, uLanternGlow: { value: new THREE.Vector3(c.r, c.g, c.b) }, uLanternFar: { value: settings.lanterns.range } },
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      });
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.visible = false;
      mesh.userData.castShadow = false;
      this.glow = { mesh, geometry: g, attrs, cap, n: 0 };
    }

    /** Draws the flat figures into the atlas: a band of two outfits after another, each of 8 facings by 4 frames in one call. */
    bake(renderer) {
      this._baked = true;
      const f = garments.figure(), cells = [];
      for (let side = 0; side < 2; side++) for (let frame = 0; frame < 4; frame++) for (let k = 0; k < 8; k++) cells.push(k, frame, side);
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(f.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(f.nrm, 3));
      g.setAttribute('aSlot', new THREE.BufferAttribute(f.slot, 1));
      g.setIndex(new THREE.BufferAttribute(f.index, 1));
      g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 3));
      g.instanceCount = cells.length / 3;
      const dress = [new THREE.Vector4(), new THREE.Vector4()], roles = new THREE.Vector2(), posed = new Map(Rome.wardrobe.POSED);
      const material = new THREE.ShaderMaterial({
        vertexShader: BAKE_VERTEX, fragmentShader: BAKE_FRAGMENT, blending: THREE.NoBlending, side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uShapes: this.uniforms.uShapes, uDressB: { value: dress }, uRoleB: { value: roles } },
      });
      const band = new THREE.WebGLRenderTarget(CELL[0] * 16, CELL[1] * 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const quad = new THREE.BufferGeometry();
      quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
      const copy = new THREE.ShaderMaterial({
        vertexShader: COPY_VERTEX, fragmentShader: COPY_FRAGMENT, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
        uniforms: { uFrom: { value: band.texture }, uBand: { value: new THREE.Vector2(0, 1 / BANDS) } },
      });
      const cam = new THREE.Camera(), figures = new THREE.Scene(), over = new THREE.Scene();
      const a = new THREE.Mesh(g, material), b = new THREE.Mesh(quad, copy);
      a.frustumCulled = b.frustumCulled = false;
      figures.add(a); over.add(b);
      const old = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear };
      renderer.autoClear = false;
      renderer.setClearColor(0x000000, 0);
      const tall = Rome.schema.CLOTHES.HANDS.indexOf('standard'), short = Object.keys(garments.HANDS).indexOf('short standard'); // it would stick out of its cell
      for (let i = 0; i < BANDS; i++) {
        for (const k of [0, 1]) { const o = FLAT[i * 2 + k] || FLAT[0]; dress[k].set(o[0], o[1], o[2] === tall ? short : o[2], 0); roles.setComponent(k, posed.get(i * 2 + k) || 0); }
        renderer.setRenderTarget(band);
        renderer.clear();
        renderer.render(figures, cam);
        copy.uniforms.uBand.value.x = i;
        renderer.setRenderTarget(this.atlas);
        renderer.render(over, cam);
      }
      renderer.setRenderTarget(old.target);
      renderer.setClearColor(old.color, old.alpha);
      renderer.autoClear = old.auto;
      for (const x of [g, quad, material, copy, band]) x.dispose();
    }

    // -- people --
    has(key) { return this.byChunk.has(key); }

    /** Adds a person (world/crowdgen.js) belonging to chunk `key`; false if the crowd is full. */
    add(key, person, now) {
      let slot;
      if (this.free.length) slot = this.free.pop();
      else if (this.high < Math.min(settings.cap, this.popCap || settings.cap)) slot = this.high++;
      else return false;
      const first = person.start(now);
      this._write(slot, first.seg);
      this.look.set(person.look, slot * 4);
      this.misc.set(person.misc, slot * 4);
      this.dress.set(Rome.wardrobe.dressOf(person.look, person.misc, person.dress), slot * 4);
      this.alive[slot] = 1;
      this.rank[slot] = person.rank === undefined ? -1 : person.rank;
      this.lantern[slot] = person.lantern === 'torch' ? 2 : person.lantern ? 1 : 0;
      this.hidden[slot] = 0;
      this.indoors[slot] = this.rank[slot] >= outAt(Rome.sky ? Rome.sky.hour : 12) ? 1 : 0;
      this.tier[slot] = 3;
      this.people[slot] = person;
      this.count++;
      this.heap.push(first.at, slot, this.gen[slot]);
      let list = this.byChunk.get(key);
      if (!list) this.byChunk.set(key, (list = []));
      list.push(slot);
      return true;
    }

    /** Marks chunk `key` as having its crowd, even when it holds nobody (so it is not generated again). */
    reserve(key) {
      if (!this.byChunk.has(key)) this.byChunk.set(key, []);
    }

    dropChunk(key) {
      const list = this.byChunk.get(key);
      if (!list) return;
      for (const slot of list) {
        this.alive[slot] = 0;
        this.gen[slot]++;
        this.people[slot] = null;
        this.tier[slot] = 3;
        this.free.push(slot);
        this.count--;
      }
      this.byChunk.delete(key);
      this._since = 1e9;
    }

    _write(slot, seg) {
      this.seg1.set([seg[0], seg[1], seg[2], seg[3]], slot * 4);
      this.seg2.set([seg[4], seg[5], seg[6], seg[7]], slot * 4);
    }

    /** Hands the people who have arrived their next segment. */
    tick(now) {
      const h = this.heap;
      let n = settings.eventsPerFrame;
      while (h.size && h.peek() <= now && n-- > 0) {
        const [t, slot, gen] = h.pop();
        if (!this.alive[slot] || this.gen[slot] !== gen) continue;
        const r = this.people[slot].next(Math.max(t, now - 0.1));
        this._take(slot, r);
        h.push(r.at, slot, gen);
      }
    }

    /** Writes the next stretch `r` of the person in `slot`, and what else changed with it. */
    _take(slot, r) {
      this._write(slot, r.seg);
      if (r.hide !== undefined) this.hidden[slot] = r.hide ? 1 : 0;
      if (r.look) this.look.set(r.look, slot * 4); // one who sat down, or changed clothes
      if (r.misc) this.misc.set(r.misc, slot * 4);
      if (r.look || r.misc) { const p = this.people[slot]; this.dress.set(Rome.wardrobe.dressOf(r.look || p.look, r.misc || p.misc, p.dress), slot * 4); }
    }

    /** The person in `slot` has other clothes on from now: `look`, `misc` and `dress` of them were changed. */
    wear(slot) {
      const p = this.people[slot];
      this.look.set(p.look, slot * 4);
      this.misc.set(p.misc, slot * 4);
      this.dress.set(Rome.wardrobe.dressOf(p.look, p.misc, p.dress), slot * 4);
    }

    /**
     * The person in `slot` moves the hands as one who speaks (ecs/systems/speech.js): `how` 1 in talk, 2 with heated words, 0 no more.
     * It is kept in the phase, as whole turns that the shader counts; the next stretch that brings a `misc` makes it theirs again.
     */
    gesture(slot, how) {
      const i = slot * 4, x = this.misc[i];
      this.misc[i] = x - Math.round(x / SAYS) * SAYS + how * SAYS;
    }

    /** True if the person in `slot` is not drawn, or is behind a camera at `cam` that looks `ahead`. */
    unseen(slot, now, cam, ahead) {
      if (this.tier[slot] === 3) return true;
      const p = this.placeOf(slot, now);
      return (p[0] - cam.x) * ahead.x + (p[1] - cam.y) * ahead.y + (p[2] - cam.z) * ahead.z < -2;
    }

    /** Where the person in `slot` is at time `now`: [x, y, z]. */
    placeOf(slot, now) {
      const a = this.seg1, b = this.seg2, i = slot * 4, u = b[i + 3] > 0 ? Math.min(1, Math.max(0, (now - a[i + 3]) / b[i + 3])) : 0;
      return [a[i] + (b[i] - a[i]) * u, a[i + 1] + (b[i + 1] - a[i + 1]) * u, a[i + 2] + (b[i + 2] - a[i + 2]) * u];
    }

    /**
     * The people out within `reach` m of (x, y, z), for the sound of them: { n: how many, one close by counting 1 and one far off
     * next to nothing, x, z: the middle of them }.
     */
    heard(x, y, z, reach, now) {
      const a = this.seg1, b = this.seg2;
      let n = 0, sx = 0, sz = 0;
      for (let slot = 0; slot < this.high; slot++) {
        if (!this.alive[slot] || this.tier[slot] === 3) continue; // at home, or too far to be drawn
        const i = slot * 4, u = b[i + 3] > 0 ? Math.min(1, Math.max(0, (now - a[i + 3]) / b[i + 3])) : 0;
        const px = a[i] + (b[i] - a[i]) * u, pz = a[i + 2] + (b[i + 2] - a[i + 2]) * u, dx = px - x, dz = pz - z;
        if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
        const k = 1 - Math.hypot(dx, a[i + 1] - y, dz) / reach;
        if (k > 0) { n += k * k; sx += px * k * k; sz += pz * k * k; }
      }
      return n ? { n, x: sx / n, z: sz / n } : { n, x, z };
    }

    /** The person in `slot` stops to talk, or goes on after it (`turn` of a person). */
    turn(slot, now) {
      const i = slot * 4, moving = this.seg2[i + 3] > 0 && now < this.seg1[i + 3] + this.seg2[i + 3];
      const r = this.people[slot].turn(now, this.placeOf(slot, now), moving);
      this._take(slot, r);
      this.heap.push(r.at, slot, ++this.gen[slot]);
    }

    /**
     * Lets the people in `box` ([x0, z0, x1, z1]), where solids came, look again whether their way is free (`recheck` of a person).
     * The people of a whole chunk take up to 25 ms: with `ms` it stops once that many milliseconds are spent and returns the
     * slot to go on from, which the next call takes as `from`. It returns -1 when all have looked.
     */
    recheck(box, now, from, ms) {
      const a = this.seg1, b = this.seg2, start = ms ? performance.now() : 0;
      for (let slot = from || 0; slot < this.high; slot++) {
        const p = this.people[slot];
        if (!p || !p.recheck) continue;
        const i = slot * 4, x0 = Math.min(a[i], b[i]), x1 = Math.max(a[i], b[i]), z0 = Math.min(a[i + 2], b[i + 2]), z1 = Math.max(a[i + 2], b[i + 2]);
        if (x1 < box[0] || x0 > box[2] || z1 < box[1] || z0 > box[3]) continue;
        const r = p.recheck(now, [a[i], a[i + 1], a[i + 2], a[i + 3], b[i], b[i + 1], b[i + 2], b[i + 3]]);
        if (r) {
          this._take(slot, r);
          this.heap.push(r.at, slot, ++this.gen[slot]);
        }
        if (ms && performance.now() - start >= ms) return slot + 1;
      }
      return -1;
    }

    /**
     * Graphics quality (ui/quality.js): `pop` is the share of the crowd that may exist and fill each tier, `reach` the
     * factor on the distances of the tiers. People already alive stay until they leave; the tiers shrink at once.
     */
    setQuality(pop, reach) {
      this.popCap = Math.max(1, Math.round(settings.cap * pop));
      this.near.cap = Math.max(1, Math.round(settings.near.cap * pop));
      this.mid.cap = Math.max(1, Math.round(settings.mid.cap * pop));
      this.far.cap = Math.max(1, Math.round(settings.far.cap * pop));
      this.qualityReach = reach;
    }

    /** The factor on every distance for a camera `h` metres above the ground (see settings.low). */
    reachAt(h) {
      const L = settings.low, t = Math.min(1, Math.max(0, (h - L.from) / (L.to - L.from)));
      return 1 + (L.boost - 1) * (1 - t * t * (3 - 2 * t));
    }

    /** Once a frame: tick, and now and then sort people into the tiers. */
    frame(camera, renderer, now, dt) {
      if (!this._baked) this.bake(renderer);
      this.tick(now);
      renderer.getDrawingBufferSize(this._v);
      this.far.material.uniforms.uScale.value = this._v.y / (2 * Math.tan((camera.fov * Math.PI) / 360));
      this.uniforms.uBlend.value = Math.min(1, Math.max(0, (now - this._repackAt) / settings.repack));
      this._since += dt;
      if (this._since >= settings.repack) {
        this._since = 0;
        this.repack(camera.position, now, camera.getWorldDirection(this._ahead));
      }
    }

    /**
     * Personal space for the near tier: people closer than `settings.space` are pushed apart, up to `maxShove`
     * metres, by a vector the shader adds to their place (so the rails stay as they are). Soldiers weigh three
     * times a civilian, so a civilian whose way runs through a column is pushed aside and the column keeps its
     * ranks. Done on the people of the near tier only, with a grid of 1.5 m cells, four times a second.
     */
    _shove(n, slot, X, Z, now, cam) {
      const S = settings, R = S.space, cell = 1.5, A = this.attrNear || (this.attrNear = this.near.attrs.aShove.array);
      const grid = new Map();
      const acc = this._acc || (this._acc = new Float32Array(S.near.cap * 2));
      acc.fill(0, 0, n * 2);
      for (let i = 0; i < n; i++) {
        const key = Math.floor(X[i] / cell) * 100003 + Math.floor(Z[i] / cell);
        const l = grid.get(key);
        if (l) l.push(i); else grid.set(key, [i]);
      }
      const mass = (s) => (this.people[s].keeps ? 8 : this.misc[s * 4 + 3] >= 2 && this.misc[s * 4 + 3] !== 5 ? 3 : 1);
      for (let i = 0; i < n; i++) {
        const cx = Math.floor(X[i] / cell), cz = Math.floor(Z[i] / cell), mi = mass(slot[i]);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const l = grid.get((cx + dx) * 100003 + (cz + dz));
          if (!l) continue;
          for (const j of l) {
            if (j <= i) continue;
            let ox = X[i] - X[j], oz = Z[i] - Z[j];
            const d = Math.hypot(ox, oz);
            if (d >= R) continue;
            if (d < 1e-3) { const a = (i * 2.399 + j) % 6.2832; ox = Math.cos(a); oz = Math.sin(a); } else { ox /= d; oz /= d; }
            const over = R - d, mj = mass(slot[j]);
            const pi = (over * mj) / (mi + mj), pj = (over * mi) / (mi + mj);
            acc[i * 2] += ox * pi; acc[i * 2 + 1] += oz * pi;
            acc[j * 2] -= ox * pj; acc[j * 2 + 1] -= oz * pj;
          }
        }
      }
      const max = S.maxShove, nw = this.shoveNew, carts = this.vehicles ? this.vehicles.around(cam.x, cam.z, S.near.radius * 2 + 10, now) : [], columns = Rome.processions ? Rome.processions.around(now) : [];
      const ways = columns.length ? columns.concat(carts) : carts; // people stand aside for a procession as for a cart
      for (let i = 0; i < n; i++) {
        const s = slot[i];
        let ax = acc[i * 2], az = acc[i * 2 + 1];
        const m = Math.hypot(ax, az);
        if (m > max) { ax *= max / m; az *= max / m; }
        if (this.people[s].keeps) ax = az = 0; // in a procession: they keep their place in it
        else if (this._makeWay(s, X[i], Z[i], ax, az, ways)) { ax = this._way[0]; az = this._way[1]; }
        else if (m > 0.05 && this.footing && this.footing.blocked(X[i] + ax, Z[i] + az, this.seg1[s * 4 + 1])) ax = az = 0; // not into a wall
        const gx = ax - nw[s * 2], gz = az - nw[s * 2 + 1], g = Math.hypot(gx, gz), step = S.stride * S.repack;
        if (g > step) { ax = nw[s * 2] + (gx * step) / g; az = nw[s * 2 + 1] + (gz * step) / g; } // they walk there, they do not jump
        // old = what the last repack aimed at (the blend has reached it); new = this one
        A[i * 4] = nw[s * 2]; A[i * 4 + 1] = nw[s * 2 + 1]; A[i * 4 + 2] = ax; A[i * 4 + 3] = az;
        nw[s * 2] = ax; nw[s * 2 + 1] = az;
      }
      this._repackAt = now;
    }

    /**
     * Where the person in `slot`, at (x, z) and pushed (ax, az) by others, stands aside for a cart: true, with the push in
     * `_way`, if one is on them or about to be. They keep to the side they are on, unless a wall is there. They set off as the
     * animals come within `carts.ahead` metres and are back `carts.behind` after its tail.
     */
    _makeWay(slot, x, z, ax, az, carts) {
      const C = settings.carts, way = this._way, y = this.seg1[slot * 4 + 1];
      let any = false;
      for (const c of carts) {
        const dx = x - c.x, dz = z - c.z, along = dx * c.fx + dz * c.fz, ahead = Math.max(C.ahead, c.v * C.notice);
        if (along < c.box[1] - C.behind || along > c.box[2] + ahead) continue;
        const at = dx * -c.fz + dz * c.fx, need = c.box[0] + C.room; // metres to the side of its axis
        if (Math.abs(at) > need + settings.maxShove) continue;
        any = true;
        const now = at + ax * -c.fz + az * c.fx, side = this.side[slot] || (this.side[slot] = at < 0 ? -1 : 1);
        const k = Math.min(1, (along - c.box[1] + C.behind) / C.behind, (c.box[2] + ahead - along) / (ahead - 1));
        if (now * side >= need) continue; // the others' push will do
        for (const to of [side, -side]) {
          const go = (to * need - at) * k, wx = -c.fz * go, wz = c.fx * go;
          if (this.footing && this.footing.blocked(x + wx, z + wz, y)) continue;
          way[0] = wx; way[1] = wz;
          this.side[slot] = to;
          return true;
        }
      }
      if (!any) this.side[slot] = 0;
      return false;
    }

    /** Who is out is settled at once at the next repack, as after a jump of the clock. */
    jumped() { this._hour = null; }

    repack(cam, now, ahead) {
      const S = settings, H = S.hysteresis;
      // the hour: who is out, and whether lanterns burn. A jump of the clock (the time set by hand) takes effect at once.
      const sky = Rome.sky, hour = sky ? sky.hour : 12, share = outAt(hour);
      const jumped = this._hour === null || Math.abs(hour - this._hour) > 0.3;
      this._hour = hour;
      const dark = !!sky && sky.sunElevation < 1, G = this.glow;
      let lit = 0;
      const k = (this.reach || 1) * (this.qualityReach || 1);
      const R0 = S.near.radius * k, R1 = S.mid.radius * k, R2 = S.far.radius * k;
      const tiers = [this.near, this.mid, this.far];
      const n = [0, 0, 0];
      const s1 = this.seg1, s2 = this.seg2;
      const nearSlot = this._nearSlot || (this._nearSlot = new Int32Array(settings.near.cap)), nearX = this._nearX || (this._nearX = new Float32Array(settings.near.cap)), nearZ = this._nearZ || (this._nearZ = new Float32Array(settings.near.cap));
      for (let slot = 0; slot < this.high; slot++) {
        if (!this.alive[slot]) continue;
        const i = slot * 4;
        const dur = s2[i + 3];
        const u = dur > 0 ? Math.min(1, Math.max(0, (now - s1[i + 3]) / dur)) : 0;
        const x = s1[i] + (s2[i] - s1[i]) * u - cam.x;
        const y = s1[i + 1] + (s2[i + 1] - s1[i + 1]) * u - cam.y;
        const z = s1[i + 2] + (s2[i + 2] - s1[i + 2]) * u - cam.z;
        const d = Math.sqrt(x * x + y * y + z * z);
        const home = this.rank[slot] >= share ? 1 : 0;
        if (home !== this.indoors[slot] && (jumped || d > R1 || !ahead || x * ahead.x + y * ahead.y + z * ahead.z < 0)) this.indoors[slot] = home;
        if (this.indoors[slot] || this.hidden[slot]) { this.tier[slot] = 3; continue; }
        const prev = this.tier[slot];
        let t = d < R0 + (prev === 0 ? H : -H) ? 0 : d < R1 + (prev === 1 ? H : prev === 0 ? 0 : -H) ? 1 : d < R2 + (prev === 2 ? H : -H) ? 2 : 3;
        while (t < 3 && n[t] >= tiers[t].cap) t++;
        if (t > 0 && (this.misc[i + 3] > 10.5 || this.people[slot].close)) t = 3; // asleep, in a litter, at play on the ground: the flat figures only stand
        this.tier[slot] = t;
        if (t !== 0) { this.shoveNew[slot * 2] = 0; this.shoveNew[slot * 2 + 1] = 0; }
        if (t === 3) continue;
        if (t === 0) { nearSlot[n[0]] = slot; nearX[n[0]] = x + cam.x; nearZ[n[0]] = z + cam.z; }
        const T = tiers[t].attrs, o = n[t]++ * 4;
        T.aSeg1.array.set(s1.subarray(i, i + 4), o);
        T.aSeg2.array.set(s2.subarray(i, i + 4), o);
        T.aLook.array.set(this.look.subarray(i, i + 4), o);
        T.aMisc.array.set(this.misc.subarray(i, i + 4), o);
        T.aDress.array.set(this.dress.subarray(i, i + 4), o);
        if (dark && this.lantern[slot]) {
          const light = T.aMisc.array[o + 1] = 1 + this.lantern[slot]; // 2 a lantern, 3 a torch
          if (lit < G.cap && d < S.lanterns.range) {
            const g = lit * 4;
            G.attrs.aSeg1.array.set(s1.subarray(i, i + 4), g);
            G.attrs.aSeg2.array.set(s2.subarray(i, i + 4), g);
            G.attrs.aLook.array.set(this.look.subarray(i, i + 4), g);
            G.attrs.aMisc.array.set(this.misc.subarray(i, i + 4), g);
            G.attrs.aMisc.array[g + 1] = light;
            G.attrs.aShove.array[g] = t === 0 ? o : -1; // the row in the near tier, for the shove below
            lit++;
          }
        }
      }
      this._shove(n[0], nearSlot, nearX, nearZ, now, cam);
      const shoved = this.near.attrs.aShove.array, sh = G.attrs.aShove.array;
      for (let i = 0; i < lit * 4; i += 4) {
        const o = sh[i];
        for (let k = 0; k < 4; k++) sh[i + k] = o < 0 ? 0 : shoved[o + k];
      }
      if (lit || G.n) for (const name in G.attrs) G.attrs[name].needsUpdate = true;
      G.n = lit;
      G.geometry.instanceCount = lit;
      G.mesh.visible = lit > 0;
      for (let t = 0; t < 3; t++) {
        const T = tiers[t];
        T.n = n[t];
        for (const name in T.attrs) T.attrs[name].needsUpdate = true;
        if (T.geometry.isInstancedBufferGeometry) T.geometry.instanceCount = n[t];
        else T.geometry.setDrawRange(0, n[t]);
      }
      this.stats.near = n[0]; this.stats.mid = n[1]; this.stats.far = n[2]; this.stats.lanterns = lit;
    }
  }

  Rome.Crowd = Crowd;
  Rome.crowdSettings = settings;
  Rome.crowdPalette = { SKIN, WOOL };
})(window.Rome);
