/**
 * RiverWater: how the open river looks. render/textures.js calls `romeRiver` for the material of the river's surface, whose mesh
 * and map (how far each point is from the edge, and where the water is broken) come from world/shore.js.
 *
 *   facets    the surface is a net of triangles, FACET metres a side, each one flat. They are worked out for the pixel, not drawn:
 *             three low swells pass under the corners of the net and tilt the triangles, so each catches the sky and the sun in its turn.
 *             Round somebody who wades or swims they rise and fall in rings (`uStir`).
 *   edge      wet mud where the map says there is no water, then a line of foam that laps, and light, silty shallows.
 *   current   long pale streaks and flecks of foam that run along the banks and round the island, as fast as the water does.
 *   mirror    what stands on the banks, followed through the height map of render/openness.js and not through the picture, so that
 *             it is whole wherever one looks from. Its colours come from the last picture (render/depthlight.js) where it was seen there;
 *             the rest is the tone of a wall. Out where no bank is near enough to show, nothing is looked for.
 *
 * It costs less than the plain sheet of water it took the place of: a handful of noises and at most fourteen looks into a map a point.
 */
(function (Rome) {
  'use strict';

  const settings = {
    facet: 2.7, // m
    speed: 1.1, // m a second, the current
    tilt: 0.1, // how far the facets lean
    high: 27, // m above the water that a mirrored roof can reach
    steps: 7, // looks along a mirrored ray
  };

  const NONE = new THREE.DataTexture(new Uint8Array(2), 1, 1, THREE.RGFormat);
  NONE.needsUpdate = true;
  /** The map of world/shore.js; where it begins and 1 / its sides; and somebody in the water (ecs/systems/wading.js): x, z, how much they stir it, and the phase of the waves. */
  const uniforms = { uShoreMap: { value: NONE }, uShoreBox: { value: new THREE.Vector4() }, uStir: { value: new THREE.Vector4() } };

  function setMap(map) {
    if (uniforms.uShoreMap.value !== NONE) uniforms.uShoreMap.value.dispose();
    uniforms.uShoreMap.value = NONE;
    if (!map) return;
    const t = new THREE.DataTexture(map.data, map.cols, map.rows, THREE.RGFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    uniforms.uShoreMap.value = t;
    uniforms.uShoreBox.value.set(map.x0, map.z0, 1 / (map.cols * map.cell), 1 / (map.rows * map.cell));
  }

  const glsl = () => {
    const A = Rome.atmosphere, P = Rome.palette, S = settings, f = (v) => v.toFixed(4), base = Rome.Openness.BASE.toFixed(1);
    return `uniform sampler2D uShoreMap; uniform vec4 uShoreBox; uniform vec4 uStir;
          const vec3 R_RIVER = ${A.vec3(P.river, 1)}; const vec3 R_SHALLOW = ${A.vec3(P.river_shallow, 1)}; const vec3 R_MUD = ${A.vec3(P.river_silt, 1)};
          const vec3 R_FOAM = ${A.vec3(P.river_foam, 1)}; const vec3 R_BANK_WALL = ${A.vec3(P.plaster_grey, 1)};
          /** x: metres from the edge, below 0 on the mud; y: how broken the water is. */
          vec2 romeShore(vec2 p) { vec2 v = textureLod(uShoreMap, (p - uShoreBox.xy) * uShoreBox.zw, 0.0).rg; return vec2(v.x * ${f(Rome.shore.MOST - Rome.shore.LEAST)} + ${f(Rome.shore.LEAST)}, v.y); }
          float romeRoofs(vec2 p) { vec2 q = (p - uOpenBox.xy) * uOpenBox.z; return textureLod(uOpenMap, vec2(0.5 + q.x, 0.5 - q.y), 0.0).b + ${base}; }
          /** What the banks show in direction r from the water at p: rgb, and how much of it there is. \`wall\`: the tone of what was not in the last picture. */
          vec4 romeBanks(vec3 p, vec3 r, float from, vec3 wall) {
            float run = length(r.xz), up = max(r.y, 0.02), last = min(${f(S.high)} / up, 260.0 / run), first = max(from - 3.0, 0.4) / run;
            if (uMirrorOn < 0.5 || uOpenBox.w < 0.5 || first >= last) return vec4(0.0);
            if (max(abs(p.x - uOpenBox.x), abs(p.z - uOpenBox.y)) * uOpenBox.z > 0.46) return vec4(0.0);
            float before = first * 0.6, t = first, grow = pow(last / first, ${f(1 / S.steps)}), over = 0.0;
            for (int i = 0; i <= ${S.steps}; i++) {
              vec3 q = p + r * t;
              over = romeRoofs(q.xz) - q.y;
              if (over > 0.0) break;
              before = t;
              t *= grow;
            }
            if (over <= 0.0) return vec4(0.0);
            float a = before, b = t;
            for (int k = 0; k < 4; k++) { float m = 0.5 * (a + b); vec3 q = p + r * m; if (romeRoofs(q.xz) > q.y) b = m; else a = m; }
            vec3 hit = p + r * b;
            vec4 c = vec4(wall * (0.8 + 0.4 * romeHash(floor(hit.xz * 0.09))), 1.0), q = uMirrorMatrix * vec4(hit, 1.0);
            vec2 uv = q.xy / q.w * 0.5 + 0.5, in2 = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(1.0), vec2(0.94), uv);
            if (q.w > 0.1 && in2.x * in2.y > 0.0) {
              vec4 seen = textureLod(uMirrorMap, uv, 0.0);
              float away = seen.a - q.w, near = 1.5 + 0.03 * q.w;
              if (away > near * 3.0) c.a = 0.0; // one looks through there: the arch of a bridge
              else if (away > -near) c.rgb = mix(c.rgb, min(seen.rgb, vec3(12.0)), in2.x * in2.y);
            }
            return c;
          }
          /** The surface at p. \`down\`: metres downstream; \`sun\`, \`sky\`: the light that falls on it; \`lit\`: how much of the sun gets there. */
          vec3 romeRiver(vec3 p, float down, float dist, vec3 sun, vec3 sky, float lit) {
            vec2 shore = romeShore(p.xz);
            float grain = romeNoise(p.xz * 0.55);
            float d = shore.x + (grain - 0.5) * 1.3;
            float t = uTime;
            float bend = romeNoise(p.xz * 0.035) * 7.0, pixel = dist * 0.0011;
            vec3 light = sun * lit + sky;
            vec3 v = normalize(cameraPosition - p);
            // The net of triangles: which one the point is in, and its three corners.
            vec2 g = p.xz / ${f(S.facet)}, sk = g + (g.x + g.y) * 0.36602540, c0 = floor(sk), fr = sk - c0;
            vec2 step1 = fr.x > fr.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
            vec3 cx = vec3(c0.x, c0.x + step1.x, c0.x + 1.0), cz = vec3(c0.y, c0.y + step1.y, c0.y + 1.0), un = (cx + cz) * 0.21132487;
            cx = (cx - un) * ${f(S.facet)}; cz = (cz - un) * ${f(S.facet)};
            vec3 h = sin(cx * 0.61 + cz * 0.23 - t * 1.15) + sin(cz * 0.83 - cx * 0.37 + t * 0.9) + 0.8 * sin(cx * 1.31 + cz * 1.07 - t * 1.7);
            if (uStir.z > 0.0) { vec3 from = sqrt((cx - uStir.x) * (cx - uStir.x) + (cz - uStir.y) * (cz - uStir.y)); h += uStir.z * 2.2 * sin(from * 1.2 - uStir.w) * exp(-from * 0.17); }
            vec2 e1 = vec2(cx.y - cx.x, cz.y - cz.x), e2 = vec2(cx.z - cx.x, cz.z - cz.x);
            float area = e1.x * e2.y - e1.y * e2.x;
            vec2 slope = vec2((h.y - h.x) * e2.y - (h.z - h.x) * e1.y, (h.z - h.x) * e1.x - (h.y - h.x) * e2.x) / area;
            float close = smoothstep(0.8, 7.0, ${f(S.facet)} * v.y / pixel); // a facet of a pixel or two would only flicker: there the water is level
            slope *= ${f(S.tilt)} * close;
            float tone = (h.x + h.y + h.z) * 0.12 * close; // high facets are a little lighter
            // Mud: wet by the water, drier further up.
            float dry = smoothstep(-0.3, -2.6, d);
            vec3 mud = R_MUD * light * mix(0.62, 1.0, dry) * (0.88 + 0.24 * grain);
            if (d < -0.12) return mud * (0.86 + 0.28 * romeNoise(p.xz * vec2(2.9, 3.7)));
            // The water itself: silt in the shallows, in steps as the net has them, deep green-brown further out.
            float body = clamp(d + tone * 2.0, 0.0, 30.0);
            vec3 water = mix(R_SHALLOW, R_RIVER, smoothstep(0.5, 11.0, body)) * (1.0 + 0.2 * tone);
            water *= sun * mix(0.45, 1.0, lit) + sky; // muddy water glows a little in the shade, too
            if (uRain > 0.01) slope += romeRings(p.xz, t) * uRain * 0.4 * (1.0 - smoothstep(12.0, 45.0, dist));
            vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), r = reflect(-v, n);
            r.y = abs(r.y) + 0.01;
            float fres = 0.05 + 0.95 * pow(1.0 - max(dot(v, n), 0.0), 5.0);
            vec3 seen = min(romeSky(r, cameraPosition.y, romeSkyClear(r), 1.0), vec3(6.0));
            vec4 bank = romeBanks(p, reflect(-v, normalize(vec3(-slope.x * 0.3, 1.0, -slope.y * 0.3))), max(shore.x, 0.0), R_BANK_WALL * sky);
            seen = mix(seen, bank.rgb, bank.a * mix(1.0, 0.55, smoothstep(0.15, 0.6, v.y))); // from above one looks more into the water than at what it mirrors
            water = mix(water, seen, clamp(fres * 0.9 + 0.07, 0.0, 1.0));
            // The current: flecks of foam in shoals, and long pale streaks, along the banks and as fast as the water.
            float gone = down - t * ${f(S.speed)}, across = shore.x + bend, some = smoothstep(0.45, 0.72, romeNoise(vec2(gone * 0.021, shore.x * 0.06 + 9.0)));
            float streak = smoothstep(0.62, 0.9, romeNoise(vec2(gone * 0.09, across * 1.4 + 40.0))) * smoothstep(1.5, 6.0, d) * (0.12 + 0.88 * some) * (1.0 - smoothstep(120.0, 500.0, dist));
            float fleck = smoothstep(0.88, 0.93, romeNoise(vec2(gone * 0.75, across * 2.1)));
            // Foam: a line that laps at the edge, one that comes in from further out, and white water round the piers.
            float lap = sin(t * 0.9 + down * 0.13 + grain * 5.0), in2 = fract(t * 0.09 + bend * 0.21);
            float foam = 1.0 - smoothstep(0.32, 0.5 + pixel, abs(d - 0.25 - 0.28 * lap));
            foam = max(foam, (1.0 - smoothstep(0.1, 0.28 + pixel, abs(d - 3.4 + in2 * 2.9))) * smoothstep(0.35, 0.6, grain + 0.1 * lap) * sin(in2 * 3.1416) * 0.8);
            foam = max(foam, smoothstep(0.6, 0.85, shore.y * 0.75 + fleck * 0.2 + 0.35 * romeNoise(p.xz * 1.1 - vec2(0.0, t * 1.4)) * step(0.02, shore.y)));
            foam = max(foam * (1.0 - smoothstep(260.0, 800.0, dist)), fleck * (0.04 + 0.26 * some) * smoothstep(3.0, 7.0, d) * (1.0 - smoothstep(60.0, 200.0, dist)));
            water = mix(water, R_FOAM * light, clamp(streak * 0.045 + foam * 0.7, 0.0, 0.85));
            // The sun: a facet that leans the right way flashes.
            float flash = max(dot(r, R_SUN_DIR), 0.0);
            water += uLightColor * lit * (3.0 * pow(flash, 260.0) + 0.3 * pow(flash, 36.0)) * (1.0 - smoothstep(400.0, 1500.0, dist));
            return mix(mud, water, smoothstep(-0.12, 0.12, d));
          }`;
  };

  Rome.riverwater = { settings, uniforms, setMap, glsl };
})(window.Rome);
