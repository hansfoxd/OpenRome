/**
 * Mountains: the hills and mountains round Rome on the horizon, far outside the map: the Alban Hills in the
 * south-east, the Praenestine hills and Monte Gennaro in the east, Terminillo behind them, Soracte in the north. They are a
 * backdrop, drawn right after the sky dome and before everything else: one mesh, one draw call, no shadows, no depth, and
 * nothing in the city knows of it.
 *
 * The land is a fan of heights round the anchor (data/horizon.js, written by tools/geography/horizon.py from a height
 * model), at its true place in the world, so it turns and shifts rightly as the player walks or flies. Its triangles are
 * listed from the farthest ring to the nearest, which puts near hills over far ones without a depth buffer. The vertex
 * shader sets the depth by hand, so the far plane does not cut land that lies dozens of kilometres behind it.
 *
 * Light, hour, weather and haze come from the shared uniforms of render/atmosphere.js. The feet of the hills melt into
 * the haze that also ends the map, so there is no edge between the two. Strengths are in `settings`.
 *
 * From the air (`uAloft`, ecs/systems/sight.js) that haze is gone, and the land is drawn whole, down to the plain and out to the
 * sea, in the colours of render/country.js: `whole(on)` of the mesh says which.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Heights are drawn this many times their true size above the plain; places and outlines are true. */
    lift: 2.2,
    plain: 40, // metres above the sea
    /** Land under this height (metres, true) is left out: haze hides it. */
    least: 130,
    /** The feet of the hills come out of the haze between these heights (metres, true). */
    foot: [110, 520],
    /** Metres of clear air after which about a third of a hill's own colour is left. */
    clear: 44000,
    /** Share of the blue of the sky in the air before the hills. */
    blue: 0.3,
    /** Bare rock takes over from woods between these heights (metres, true). */
    rock: [1000, 1900],
  };

  const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

  /** The fan as positions, normals and triangles, far to near; `whole` holds the low land too. */
  function geometry(data) {
    const { cols, unit, rings, heights } = data, R = rings.length, s = settings, coast = Rome.country.coast();
    const h = (r, c) => parseInt(heights[r].substr(((c + cols) % cols) * 2, 2), 36) * unit;
    const pos = new Float32Array(R * cols * 3), nor = new Float32Array(R * cols * 3), sea = new Float32Array(R * cols), index = [], whole = [];
    const n = new THREE.Vector3();
    for (let r = 0, o = 0; r < R; r++) {
      const inner = Math.max(0, r - 1), outer = Math.min(R - 1, r + 1);
      for (let c = 0; c < cols; c++, o += 3) {
        const a = (c / cols) * 2 * Math.PI, east = Math.sin(a), north = Math.cos(a);
        pos[o] = east * rings[r];
        pos[o + 1] = s.plain + (h(r, c) - s.plain) * s.lift;
        pos[o + 2] = -north * rings[r];
        sea[o / 3] = rings[r] - coast(c / cols);
        // the slope outwards and clockwise
        const out = ((h(outer, c) - h(inner, c)) * s.lift) / (rings[outer] - rings[inner]);
        const round = ((h(r, c + 1) - h(r, c - 1)) * s.lift) / (rings[r] * ((4 * Math.PI) / cols));
        n.set(-out * east - round * north, 1, out * north - round * east).normalize().toArray(nor, o);
      }
    }
    for (let r = R - 2; r >= 0; r--) {
      for (let c = 0; c < cols; c++) {
        const d = (c + 1) % cols;
        const a = r * cols + c, b = r * cols + d, e = a + cols, g = b + cols;
        whole.push(a, g, e, a, b, g);
        if (Math.max(h(r, c), h(r, d), h(r + 1, c), h(r + 1, d)) >= s.least) index.push(a, g, e, a, b, g);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('aSea', new THREE.BufferAttribute(sea, 1));
    geo.setIndex(index);
    geo.userData.index = [geo.index, new THREE.BufferAttribute(new Uint32Array(whole), 1)];
    return geo;
  }

  /** The mesh, or null without the data. `far` is the view distance, as for the sky dome. */
  function build(far) {
    const data = Rome.data.get('horizon');
    if (!data) return null;
    const s = settings, P = Rome.palette, A = Rome.atmosphere;
    const lifted = (h) => f(s.plain + (h - s.plain) * s.lift);
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, Rome.country.uniforms),
      vertexShader: `attribute float aSea;
        varying float vSea;
        varying vec3 vWorld;
        varying vec3 vUp;
        void main() {
          vWorld = position;
          vUp = normal;
          vSea = aSea;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
          gl_Position.z = gl_Position.w * 0.99999; // inside the far plane, wherever it is
        }`,
      fragmentShader: A.glsl(far) + Rome.country.glsl() + `
        varying float vSea;
        varying vec3 vWorld;
        varying vec3 vUp;
        void main() {
          vec3 ray = vWorld - cameraPosition;
          float t = length(ray);
          vec3 d = ray / t;
          // woods and fields below, bare rock on the high tops
          float patches = romeNoise(vWorld.xz * 0.0011) * 0.6 + romeNoise(vWorld.xz * 0.0037) * 0.4;
          vec3 land = mix(${A.vec3(P.mountainWood, 1)}, ${A.vec3(P.mountainField, 1)}, smoothstep(0.45, 0.7, patches) * (1.0 - smoothstep(${lifted(300)}, ${lifted(900)}, vWorld.y)));
          land = mix(land, ${A.vec3(P.mountainRock, 1)}, smoothstep(${lifted(s.rock[0])}, ${lifted(s.rock[1])}, vWorld.y + (patches - 0.5) * 900.0));
          float water = 0.0;
          if (uAloft > 0.0) { // the plain between the city and the hills, and the sea beyond it
            float px = max(length(dFdx(vWorld.xz)), length(dFdy(vWorld.xz)));
            vec3 low = romeLand(vWorld.xz, 0.0, (1.0 - normalize(vUp).y) * 0.4, px);
            land = mix(land, mix(low, land, smoothstep(${lifted(150)}, ${lifted(450)}, vWorld.y)), uAloft);
            water = smoothstep(-150.0, 150.0, vSea) * uAloft;
            land = mix(land, ${A.vec3(P.sea, 1)}, water);
          }
          float sun = max(dot(normalize(vUp), uLightDir), 0.0) * (1.0 - 0.5 * uCloudCover);
          vec3 c = land * (uLightColor * sun * ${f(A.settings.sun / Math.PI)} + uSkyLight * 0.3);
          // the eye sees no colour by moonlight, and far land is darker than the sky
          c = mix(c, uSkyLight * dot(c, vec3(0.2126, 0.7152, 0.0722)) * 1.1, uNight);
          c = mix(c, romeSkyClear(vec3(d.x, abs(d.y), d.z)), water * 0.45);
          // the air in front: what the sky dome shows there, with some of the sky's blue
          vec3 air = romeSky(d, cameraPosition.y, romeSkyClear(d), 0.0);
          float foot = smoothstep(${lifted(s.foot[0])}, ${lifted(s.foot[1])}, vWorld.y);
          foot = mix(foot, 1.0, uAloft);
          air = mix(air, uSkyMid, ${f(s.blue)} * foot);
          c = mix(air, c, mix(exp(-t * uFogMul * uClear / ${f(s.clear)}), exp(-romeOpticalAloft(cameraPosition, d, t)), uAloft) * foot);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(geometry(data), mat);
    mesh.renderOrder = -999; // after the sky dome (-1000)
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {}; // nothing aims at it
    mesh.whole = (on) => mesh.geometry.setIndex(mesh.geometry.userData.index[on ? 1 : 0]);
    return mesh;
  }

  Rome.mountains = { settings, build };
})(window.Rome);
