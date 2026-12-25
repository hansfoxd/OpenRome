/**
 * Steam: the warm wet air that fills the hot rooms of the baths, thinner in the warm rooms. The wisps over the water are
 * plumes (render/smoke.js); this is what hangs between them and takes the far wall of a hall from sight.
 *
 * A room is a box of air (`air` in data/interiors, as the emitters `air` of world/interiors.js). How much of it lies before a
 * point of the picture is worked out from where the line of sight goes in and out of the box, so there is nothing to draw: no
 * sheets of mist that cut through people and walls, and what is near stays clear. It is thickest under the vault and drifts.
 * It is a patch of the shaders' fog, like the lamps of render/lamplight.js, so whatever has fog has it. Away from the baths it
 * costs one comparison.
 */
(function (Rome) {
  'use strict';

  const MOST = 6; // boxes the shaders have room for

  const settings = {
    /** Of a hot room (amount 1): the share of what one sees that a metre of its air takes away. */
    thick: 0.026,
    /** No more than this of a thing is ever hidden. */
    most: 0.6,
    /** How bright it is: in daylight, and by the lamps, by day and at night. */
    day: 0.74,
    lamps: [0.04, 0.09],
    /** m from the eye over which the air of a room fades out, and by which a box must be nearer than the first left out for its full share. */
    range: [45, 60],
    fade: 3,
  };

  const V4 = () => new THREE.Vector4();
  /** Shared by every material (render/atmosphere.js): the corners of the boxes seen from the eye and turned with the building, with the amount in the first; the turn; the drift; the colour. */
  const uniforms = {
    uSteamCount: { value: 0 }, uSteamLow: { value: Array.from({ length: MOST }, V4) }, uSteamHigh: { value: Array.from({ length: MOST }, V4) },
    uSteamTurn: { value: new THREE.Vector2(1, 0) }, uSteamDrift: { value: 0 }, uSteamTint: { value: new THREE.Vector3() },
  };

  const GLSL = `
      uniform float uSteamCount, uSteamDrift; uniform vec4 uSteamLow[${MOST}], uSteamHigh[${MOST}]; uniform vec2 uSteamTurn; uniform vec3 uSteamTint;
      /** How much of what lies t metres from the eye along d is hidden by steam. */
      float romeSteam(vec3 d, float t) {
        if (uSteamCount < 0.5) return 0.0;
        vec3 e = vec3(d.x * uSteamTurn.x + d.z * uSteamTurn.y, d.y, d.z * uSteamTurn.x - d.x * uSteamTurn.y);
        e = mix(e, vec3(1e-5), vec3(lessThan(abs(e), vec3(1e-5))));
        float od = 0.0;
        for (int i = 0; i < ${MOST}; i++) {
          if (float(i) > uSteamCount - 0.5) break;
          vec3 a = uSteamLow[i].xyz / e, b = uSteamHigh[i].xyz / e, near = min(a, b), far = max(a, b);
          float t0 = max(max(near.x, near.y), max(near.z, 0.0)), t1 = min(min(far.x, far.y), min(far.z, t));
          if (t1 <= t0) continue;
          float mid = 0.5 * (t0 + t1), up = (mid * e.y - uSteamLow[i].y) / (uSteamHigh[i].y - uSteamLow[i].y);
          vec3 p = cameraPosition + d * mid;
          float n = romeNoise(p.xz * 0.45 + vec2(uSteamDrift, p.y * 0.4 - uSteamDrift)) * 0.65 + romeNoise(p.zx * 1.1 + vec2(p.y * 0.9 - 1.7 * uSteamDrift, uSteamDrift)) * 0.35;
          od += uSteamLow[i].w * (t1 - t0) * (0.75 + 0.5 * up) * (0.15 + 1.7 * n);
        }
        return ${settings.most.toFixed(2)} * (1.0 - exp(-od * ${(1 / settings.most).toFixed(3)}));
      }`;

  /** Adds the steam to the shaders' fog. Call before any material is compiled, after the atmosphere is installed. */
  function install() {
    const chunk = THREE.ShaderChunk;
    chunk.fog_pars_fragment += GLSL;
    chunk.fog_fragment += `
      #ifdef USE_FOG
        if (uSteamCount > 0.5) {
          vec3 romeWarm = uSteamTint;
          #ifdef TONE_MAPPING
            romeWarm = toneMapping(romeWarm);
          #endif
          gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(romeWarm, 1.0)).rgb, romeSteam(romeDir, romeT));
        }
      #endif`;
  }

  const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const linear = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

  /** The air of the rooms near the camera. `set` takes the emitters { t: 'air', low, high, turn: [cos, sin], amount } of one building, its corners in the world turned back by `turn`. */
  class Steam {
    constructor() {
      this.rooms = new Map(); // key -> its boxes
      this.on = true;
      this.pale = linear(Rome.palette.steam);
      this.glow = linear(Rome.palette.lampGlow);
    }

    set(key, boxes) { if (boxes.length) this.rooms.set(key, boxes); else this.rooms.delete(key); }

    /** Once a frame: which boxes count, and their light. */
    frame(eye) {
      const near = [], S = settings, U = uniforms;
      if (this.on) for (const boxes of this.rooms.values()) for (const b of boxes) {
        const [c, s] = b.turn, at = [eye.x * c + eye.z * s, eye.y, eye.z * c - eye.x * s], gap = (k) => Math.max(b.low[k] - at[k], 0, at[k] - b.high[k]), d = Math.hypot(gap(0), gap(1), gap(2));
        if (d < S.range[1]) near.push({ b, at, d });
      }
      U.uSteamCount.value = 0;
      if (!near.length) return;
      near.sort((p, q) => p.d - q.d);
      const turn = near[0].b.turn, next = near[MOST];
      let n = 0;
      for (const { b, at, d } of near.slice(0, MOST)) {
        if (b.turn[0] !== turn[0] || b.turn[1] !== turn[1]) continue; // another building: it has its turn when it is the nearest
        const amount = S.thick * b.amount * (1 - ease(S.range[0], S.range[1], d)) * (next ? Math.min(1, (next.d - d) / S.fade) : 1);
        U.uSteamLow.value[n].set(b.low[0] - at[0], b.low[1] - at[1], b.low[2] - at[2], amount);
        U.uSteamHigh.value[n].set(b.high[0] - at[0], b.high[1] - at[1], b.high[2] - at[2], 0);
        n++;
      }
      const A = Rome.atmosphere.uniforms, sky = A.uSkyLight.value, night = A.uNight.value, lamps = S.lamps[0] + (S.lamps[1] - S.lamps[0]) * night;
      U.uSteamCount.value = n;
      U.uSteamTurn.value.set(turn[0], turn[1]);
      U.uSteamDrift.value = (Rome.clock.t * 0.07) % 4096;
      U.uSteamTint.value.set(...['x', 'y', 'z'].map((k, i) => this.pale[i] * sky[k] * S.day + this.glow[i] * lamps));
    }
  }

  Steam.settings = settings;
  Rome.Steam = Steam;
  Rome.steam = { uniforms, install, GLSL };
})(window.Rome);
